'use client'

import { useActionState, useRef, useState } from 'react'
import { confirmarConciliacaoOfx } from '@/actions/central-ofx'
import type { ResultadoConta } from '@/lib/central/contas'
import { lerExtratoOfx, type LinhaOfx } from '@/lib/central/ofx'
import { sugerirConciliacaoOfx, type ConciliacaoOfx, type ParcelaConciliavel } from '@/lib/central/conciliar-ofx'

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

function dataBr(dia: string) {
  return dia.split('-').reverse().join('/')
}

const respostaInicial: ResultadoConta = { ok: false, mensagem: '' }

function BotaoConciliar({ linha, parcela, conta }: { linha: LinhaOfx; parcela: ParcelaConciliavel; conta: { id: string; nome: string } }) {
  const [resultado, acao, pendente] = useActionState(confirmarConciliacaoOfx, respostaInicial)
  return <form action={acao} className="mt-2 flex flex-col items-start gap-1">
    <input type="hidden" name="conta_id" value={conta.id} />
    <input type="hidden" name="parcela_id" value={parcela.id} />
    <input type="hidden" name="fitid" value={linha.fitId} />
    <input type="hidden" name="data" value={linha.data} />
    <input type="hidden" name="centavos" value={String(linha.centavos)} />
    {!resultado.ok && <button type="submit" disabled={pendente}
      className="min-h-11 rounded-lg bg-marinho px-3 text-xs font-bold text-white disabled:opacity-50">
      {pendente ? 'Salvando…' : 'Confirmar vínculo e baixa'}
    </button>}
    {!resultado.ok && <p className="text-xs text-slate-600">Atualiza o saldo de {conta.nome} na Central.</p>}
    {resultado.mensagem && <p role={resultado.ok ? 'status' : 'alert'} className={resultado.ok ? 'text-xs font-semibold text-emerald-800' : 'text-xs font-semibold text-red-800'}>{resultado.mensagem}</p>}
  </form>
}

type BancoOfx = { id: string; nome: string }
type VinculoRecente = { conta_id: string; fitid: string }

export function PreviaOfx({ parcelas, limiteAtingido, bancos, vinculos }: {
  parcelas: ParcelaConciliavel[]; limiteAtingido: boolean; bancos: BancoOfx[]; vinculos: VinculoRecente[];
}) {
  const [previa, setPrevia] = useState<ConciliacaoOfx[] | null>(null)
  const [contaId, setContaId] = useState('')
  const conta = bancos.find(b => b.id === contaId)
  const [erro, setErro] = useState('')
  const [nome, setNome] = useState('')
  const [processando, setProcessando] = useState(false)
  const ultima = useRef(0)
  const jaConciliados = new Set(vinculos.filter(v => v.conta_id === contaId).map(v => v.fitid))

  async function carregar(arquivo?: File) {
    const solicitacao = ++ultima.current
    setPrevia(null)
    setErro('')
    setNome('')
    setProcessando(Boolean(arquivo))
    if (!arquivo) return
    try {
      if (arquivo.size > 10_000_000) throw new Error('O limite é 10 MB por arquivo.')
      const bytes = await arquivo.arrayBuffer()
      const utf8 = new TextDecoder('utf-8').decode(bytes)
      const texto = utf8.includes('\uFFFD') ? new TextDecoder('windows-1252').decode(bytes) : utf8
      const achadas = lerExtratoOfx(texto)
      if (solicitacao === ultima.current) {
        setPrevia(sugerirConciliacaoOfx(achadas, parcelas))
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
      <section className="rounded-2xl border border-[#E7E1D2] bg-white p-4 sm:p-6">
        <label className="text-sm font-bold text-marinho">Selecionar extrato (.ofx)
          <input type="file" accept=".ofx" onChange={e => void carregar(e.target.files?.[0])} className="mt-2 block w-full rounded-lg border border-slate-300 p-3 text-sm" />
        </label>
        {bancos.length > 0 && <label className="mt-4 block text-sm font-bold text-marinho">Conta bancária deste extrato
          <select value={contaId} onChange={e => setContaId(e.target.value)} className="mt-2 block min-h-11 w-full rounded-lg border border-slate-400 bg-white px-3 text-sm">
            <option value="">Selecione a conta que emitiu o extrato</option>
            {bancos.map(b => <option key={b.id} value={b.id}>{b.nome}</option>)}
          </select>
        </label>}
        <p className="mt-2 text-sm text-slate-600">O arquivo fica no navegador. A Central grava apenas as linhas que você confirmar, com baixa da parcela e atualização do saldo interno. Nenhum dinheiro é movimentado no banco.</p>
        {bancos.length === 0 && <p className="mt-2 text-sm text-amber-900">Para confirmar vínculos, cadastre uma conta bancária e habilite a conciliação neste ambiente.</p>}
        {limiteAtingido && <p className="mt-2 text-sm text-amber-900">Há mais de 500 parcelas em aberto. A comparação usa as 500 primeiras por vencimento.</p>}
        {processando && <p role="status" className="mt-2 text-sm">Lendo extrato…</p>}
        {erro && <p role="alert" className="mt-2 text-sm font-semibold text-red-800">{erro}</p>}
      </section>
      {previa && (
        <section className="rounded-2xl border border-[#E7E1D2] bg-white p-4 sm:p-6">
          <h2 className="break-all text-lg font-bold text-marinho">{nome}</h2>
          <p className="mt-1 text-sm text-slate-700">{previa.length} registros · {previa.filter(r => r.sugestao).length} sugestões</p>
          {previa.length > 300 && <p className="mt-2 text-xs text-slate-600">Mostrando os primeiros 300 registros.</p>}
          <ul className="mt-3 divide-y divide-slate-200">
            {previa.slice(0, 300).map(({ linha, sugestao, estado }) => (
              <li key={linha.fitId} className="grid gap-1 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto]">
                <div className="min-w-0 break-words">
                  <p className="font-semibold text-marinho">{linha.descricao || 'Sem descrição'}</p>
                  <p className="text-xs text-slate-600">{dataBr(linha.data)} · {sugestao ? 'Sugestão: ' + sugestao.descricao : estado === 'conferir' ? 'Mais de um par possível. Confira manualmente.' : 'Sem par exato na data e no valor.'}</p>
                  {jaConciliados.has(linha.fitId)
                    ? <p className="mt-2 text-xs font-bold text-emerald-800">Já conciliada nesta conta.</p>
                    : sugestao && conta
                      ? <BotaoConciliar key={JSON.stringify([conta.id, sugestao.id, linha.fitId])} linha={linha} parcela={sugestao} conta={conta} />
                      : sugestao && bancos.length > 0
                        ? <p className="mt-2 text-xs text-slate-600">Selecione a conta bancária para confirmar.</p> : null}
                </div>
                <p className="font-mono font-bold text-marinho">{moeda.format(linha.centavos / 100)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
