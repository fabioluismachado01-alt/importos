'use client'

import { useActionState, useRef, useState } from 'react'
import { confirmarConciliacaoOfx } from '@/actions/central-ofx'
import type { ResultadoConta } from '@/lib/central/contas'
import { finalConta, lerExtratoOfxCompleto, type LinhaOfx } from '@/lib/central/ofx'
import { sugerirConciliacaoOfx, TOLERANCIA_DIAS_MAX, TOLERANCIA_DIAS_PADRAO, type AjusteOfx, type ConciliacaoOfx, type EstadoConciliacao, type ParcelaConciliavel } from '@/lib/central/conciliar-ofx'
import { Valor, Nome, TextoComValor } from '@/components/privacidade/Privacidade'
import { Cartao, Selo, TabelaERP, type TomSelo } from '@/components/central/ui'

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

function dataBr(dia: string) {
  return dia.split('-').reverse().join('/')
}

const respostaInicial: ResultadoConta = { ok: false, mensagem: '' }

const rotuloEstado: Record<EstadoConciliacao, string> = {
  'SUGERIDA': 'Sugestão', 'VALOR DIFERENTE': 'Valor diferente', 'CONFERIR': 'Conferir', 'SEM LANÇAMENTO': 'Sem lançamento',
}
const TOM_ESTADO: Record<EstadoConciliacao, TomSelo> = {
  'SUGERIDA': 'positivo', 'VALOR DIFERENTE': 'atencao', 'CONFERIR': 'neutro', 'SEM LANÇAMENTO': 'negativo',
}

type OrigemOfx = { sha256: string; nome: string; linhas: number; bankId: string; acctId: string }

function BotaoConciliar({ linha, parcela, conta, tolerancia, ajuste, origem }: { linha: LinhaOfx; parcela: ParcelaConciliavel; conta: { id: string; nome: string }; tolerancia: number; ajuste: AjusteOfx | null; origem: OrigemOfx }) {
  const [resultado, acao, pendente] = useActionState(confirmarConciliacaoOfx, respostaInicial)
  return <form action={acao} className="mt-2 flex flex-col items-start gap-1">
    <input type="hidden" name="conta_id" value={conta.id} />
    <input type="hidden" name="parcela_id" value={parcela.id} />
    <input type="hidden" name="fitid" value={linha.fitId} />
    <input type="hidden" name="data" value={linha.data} />
    <input type="hidden" name="centavos" value={String(linha.centavos)} />
    <input type="hidden" name="tolerancia" value={String(tolerancia)} />
    <input type="hidden" name="arquivo_sha256" value={origem.sha256} />
    <input type="hidden" name="arquivo_nome" value={origem.nome} />
    <input type="hidden" name="arquivo_linhas" value={String(origem.linhas)} />
    <input type="hidden" name="ofx_bankid" value={origem.bankId} />
    <input type="hidden" name="ofx_acctid" value={origem.acctId} />
    {ajuste && <input type="hidden" name="aprovar_diferenca" value="1" />}
    {ajuste && !resultado.ok && <p className="text-xs text-amber-950">
      <TextoComValor>{'Parcela de ' + moeda.format(Math.abs(parcela.centavos) / 100) + '. ' + (ajuste.juros ? 'Juros/multa: ' + moeda.format(ajuste.juros / 100) : 'Desconto: ' + moeda.format(ajuste.desconto / 100)) + '.'}</TextoComValor>
    </p>}
    {!resultado.ok && <button type="submit" disabled={pendente}
      className="min-h-11 rounded-[10px] bg-marinho px-3 text-xs font-bold text-white disabled:opacity-50">
      {pendente ? 'Salvando…' : ajuste ? 'Aprovar diferença e dar baixa' : 'Confirmar vínculo e baixa'}
    </button>}
    {!resultado.ok && <p className="text-xs text-[#5B6472]">Atualiza o saldo de {conta.nome} na Central.</p>}
    {resultado.aviso && <p role="alert" className="text-xs font-semibold text-amber-900"><TextoComValor>{resultado.aviso}</TextoComValor></p>}
    {resultado.mensagem && <p role={resultado.ok ? 'status' : 'alert'} className={resultado.ok ? 'text-xs font-semibold text-emerald-800' : 'text-xs font-semibold text-red-800'}><TextoComValor>{resultado.mensagem}</TextoComValor></p>}
  </form>
}

type BancoOfx = { id: string; nome: string; conta_final: string | null }
type VinculoRecente = { conta_id: string; fitid: string }
type ArquivoRecente = { conta_id: string; arquivo_sha256: string; created_at: string }

async function sha256Hex(bytes: ArrayBuffer) {
  const h = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(h), b => b.toString(16).padStart(2, '0')).join('')
}

export function PreviaOfx({ parcelas, limiteAtingido, bancos, vinculos, arquivos = [] }: {
  parcelas: ParcelaConciliavel[]; limiteAtingido: boolean; bancos: BancoOfx[]; vinculos: VinculoRecente[]; arquivos?: ArquivoRecente[];
}) {
  const [previa, setPrevia] = useState<ConciliacaoOfx[] | null>(null)
  const [contaId, setContaId] = useState('')
  const conta = bancos.find(b => b.id === contaId)
  const [erro, setErro] = useState('')
  const [nome, setNome] = useState('')
  const [processando, setProcessando] = useState(false)
  const [linhas, setLinhas] = useState<LinhaOfx[] | null>(null)
  const [tolerancia, setTolerancia] = useState(TOLERANCIA_DIAS_PADRAO)
  const [origem, setOrigem] = useState<OrigemOfx | null>(null)
  const [avisosArquivo, setAvisosArquivo] = useState<string[]>([])
  const repetido = origem && conta ? arquivos.find(a => a.conta_id === conta.id && a.arquivo_sha256 === origem.sha256) : undefined
  const finalArquivo = origem ? finalConta(origem.acctId) : ''
  const contaDivergente = Boolean(conta?.conta_final && finalArquivo && conta.conta_final !== finalArquivo)
  const ultima = useRef(0)
  const jaConciliados = new Set(vinculos.filter(v => v.conta_id === contaId).map(v => v.fitid))

  async function carregar(arquivo?: File) {
    const solicitacao = ++ultima.current
    setPrevia(null)
    setLinhas(null)
    setOrigem(null)
    setAvisosArquivo([])
    setErro('')
    setNome('')
    setProcessando(Boolean(arquivo))
    if (!arquivo) return
    try {
      if (arquivo.size > 10_000_000) throw new Error('O limite é 10 MB por arquivo.')
      const bytes = await arquivo.arrayBuffer()
      const utf8 = new TextDecoder('utf-8').decode(bytes)
      const texto = utf8.includes('\uFFFD') ? new TextDecoder('windows-1252').decode(bytes) : utf8
      const extrato = lerExtratoOfxCompleto(texto)
      const achadas = extrato.linhas
      const sha256 = await sha256Hex(bytes)
      if (solicitacao === ultima.current) {
        setLinhas(achadas)
        setAvisosArquivo(extrato.avisos)
        setOrigem({ sha256, nome: arquivo.name.slice(0, 255), linhas: achadas.length, bankId: extrato.bankId, acctId: extrato.acctId })
        setPrevia(sugerirConciliacaoOfx(achadas, parcelas, { toleranciaDias: tolerancia }))
        setNome(arquivo.name)
      }
    } catch (e) {
      if (solicitacao === ultima.current) setErro(e instanceof Error ? e.message : 'Não foi possível abrir o arquivo.')
    } finally {
      if (solicitacao === ultima.current) setProcessando(false)
    }
  }
  return (
    <div className="space-y-4">
      <section className="rounded-[14px] border border-[#E7E1D2] bg-white p-4 sm:p-5">
        <label className="text-sm font-bold text-marinho">Selecionar extrato (.ofx)
          <input type="file" accept=".ofx" onChange={e => void carregar(e.target.files?.[0])} className="mt-2 block w-full rounded-lg border border-[#8A8270] p-3 text-sm" />
        </label>
        <label className="mt-4 block text-sm font-bold text-marinho">Tolerância de datas (dias, para mais ou para menos)
          <input type="number" min={0} max={TOLERANCIA_DIAS_MAX} step={1} value={tolerancia}
            onChange={e => {
              const n = Math.min(TOLERANCIA_DIAS_MAX, Math.max(0, Math.trunc(Number(e.target.value) || 0)))
              setTolerancia(n)
              if (linhas) setPrevia(sugerirConciliacaoOfx(linhas, parcelas, { toleranciaDias: n }))
            }}
            className="mt-2 block min-h-11 w-32 rounded-lg border border-[#8A8270] bg-white px-3 text-sm" />
        </label>
        {bancos.length > 0 && <label className="mt-4 block text-sm font-bold text-marinho">Conta bancária deste extrato
          <select value={contaId} onChange={e => setContaId(e.target.value)} className="mt-2 block min-h-11 w-full rounded-lg border border-[#8A8270] bg-white px-3 text-sm">
            <option value="">Selecione a conta que emitiu o extrato</option>
            {bancos.map(b => <option key={b.id} value={b.id}>{b.nome}</option>)}
          </select>
        </label>}
        <p className="mt-2 text-sm text-[#5B6472]">O arquivo fica no navegador. A Central grava apenas as linhas que você confirmar, com baixa da parcela e atualização do saldo interno. Nenhum dinheiro é movimentado no banco.</p>
        {bancos.length === 0 && <p className="mt-2 text-sm text-amber-900">Para confirmar vínculos, cadastre uma conta bancária e habilite a conciliação neste ambiente.</p>}
        {limiteAtingido && <p className="mt-2 text-sm text-amber-900">Há mais de 500 parcelas em aberto. A comparação usa as 500 primeiras por vencimento.</p>}
        {processando && <p role="status" className="mt-2 text-sm">Lendo extrato…</p>}
        {avisosArquivo.map(a => <p key={a} role="alert" className="mt-2 text-sm text-amber-900">{a}</p>)}
        {repetido && <p role="alert" className="mt-2 text-sm font-semibold text-amber-900">Este mesmo arquivo já foi usado em {conta?.nome} em {dataBr(repetido.created_at.slice(0, 10))}. As linhas já conciliadas aparecem marcadas.</p>}
        {contaDivergente && <p role="alert" className="mt-2 text-sm font-semibold text-amber-900">O extrato é da conta final {finalArquivo}, mas {conta?.nome} está cadastrada com final {conta?.conta_final}. Confira a conta escolhida.</p>}
        {erro && <p role="alert" className="mt-2 text-sm font-semibold text-red-800">{erro}</p>}
      </section>
      {previa && (
        <Cartao titulo={<span className="break-all">{nome}</span>}
          descricao={previa.length > 300 ? 'Mostrando os primeiros 300 registros.' : undefined}>
          <dl className="mb-3 flex flex-wrap gap-2 text-xs">
            <div className="flex items-center gap-1.5"><dt className="sr-only">Registros</dt><dd><Selo tom="neutro"><span className="num mr-1">{previa.length}</span> registros</Selo></dd></div>
            <div><dt className="sr-only">Sugestões</dt><dd><Selo tom="positivo"><span className="num mr-1">{previa.filter(r => r.estado === 'SUGERIDA').length}</span> sugestões</Selo></dd></div>
            <div><dt className="sr-only">Valor diferente</dt><dd><Selo tom="atencao"><span className="num mr-1">{previa.filter(r => r.estado === 'VALOR DIFERENTE').length}</span> com valor diferente</Selo></dd></div>
            <div><dt className="sr-only">Sem lançamento</dt><dd><Selo tom="negativo"><span className="num mr-1">{previa.filter(r => r.estado === 'SEM LANÇAMENTO').length}</span> sem lançamento</Selo></dd></div>
          </dl>
          <TabelaERP rotulo="Linhas do extrato" alturaMax="40rem">
            <thead><tr><th>Data</th><th>Descrição no extrato</th><th>Situação</th><th>Conta em aberto</th><th className="n">Valor</th><th>Ação</th></tr></thead>
            <tbody>
              {previa.slice(0, 300).map(({ linha, sugestao, estado, dias, ajuste }) => (
                <tr key={linha.fitId}>
                  <td className="num whitespace-nowrap">{dataBr(linha.data)}</td>
                  <td className="min-w-[11rem] font-semibold text-[#0B1F3A]">{linha.descricao ? <Nome>{linha.descricao}</Nome> : 'Sem descrição'}</td>
                  <td><Selo tom={TOM_ESTADO[estado]}>{rotuloEstado[estado]}</Selo></td>
                  <td className="min-w-[11rem] text-xs text-[#3B4656]">{sugestao ? <><Nome>{sugestao.descricao}</Nome>{' · vence ' + dataBr(sugestao.data) + (dias ? ' (' + (dias > 0 ? '+' : '') + dias + ' dias)' : '')}</> : estado === 'CONFERIR' ? 'Mais de um par possível. Confira manualmente.' : 'Nenhuma conta em aberto corresponde.'}</td>
                  <td className={'n ' + (linha.centavos < 0 ? 'text-[#B42318]' : 'text-[#1F7A4D]')}><Valor>{moeda.format(linha.centavos / 100)}</Valor></td>
                  <td className="min-w-[12rem]">
                    {jaConciliados.has(linha.fitId)
                      ? <Selo tom="positivo">Já conciliada</Selo>
                      : sugestao && conta && origem
                        ? <BotaoConciliar key={JSON.stringify([conta.id, sugestao.id, linha.fitId, tolerancia])} linha={linha} parcela={sugestao} conta={conta} tolerancia={tolerancia} ajuste={estado === 'VALOR DIFERENTE' ? ajuste : null} origem={origem} />
                        : sugestao && bancos.length > 0
                          ? <span className="text-xs text-[#5B6472]">Escolha a conta bancária acima.</span> : <span className="text-[#5B6472]">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr>
              <td colSpan={4}>Saldo das linhas exibidas</td>
              <td className="n"><Valor>{moeda.format(previa.slice(0, 300).reduce((t, r) => t + r.linha.centavos, 0) / 100)}</Valor></td>
              <td />
            </tr></tfoot>
          </TabelaERP>
        </Cartao>
      )}
    </div>
  )
}
