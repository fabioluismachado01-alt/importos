'use client'

import { useActionState, useRef, useState } from 'react'
import { ajustarContagemLocal, salvarMovimentoLocal } from '@/actions/central-est-movimento-local'
import type { ResultadoMovimentoLocal } from "@/lib/central/est-movimento-local"
import { Nome, Numero, usePrivacidade } from '@/components/privacidade/Privacidade'
import { ocultaNome } from '@/lib/privacidade'

type Produto = { id: string; nome: string; sku_interno: string | null; ativo: boolean }
type Local = { id: string; nome: string; codigo: string; saldo: number | null; ativo: boolean }
type Linha = { chave: string; origem: string | null; destino: string; quantidade: number; referencia: string | null; instante: string; autor: string; saldoAntes: number | null; saldoContado: number | null; motivo: string | null }
type Dados = { locais: Local[]; historico: Linha[] }
const card = 'space-y-3 rounded-xl border border-slate-200 bg-white p-4'
const input = 'mt-1 block min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-base text-marinho'
const botao = 'min-h-11 rounded-lg bg-marinho px-4 py-2 text-sm font-semibold text-white disabled:opacity-50'
const texto = 'text-sm font-semibold text-marinho'
const dataBrasilia = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })

function FormMovimento({ produto, locais, transferencia }: { produto: Produto; locais: Local[]; transferencia: boolean }) {
  const pendencia = useRef('')
  const [origem, setOrigem] = useState('')
  const [r, enviar, pendente] = useActionState(async (estado: ResultadoMovimentoLocal, form: FormData) => {
    if (!pendencia.current) pendencia.current = crypto.randomUUID()
    form.set('chave', pendencia.current)
    const retorno = await salvarMovimentoLocal(estado, form)
    if (retorno.ok) {
      pendencia.current = ''
      setOrigem('')
    }
    return retorno
  }, { ok: false, mensagem: '' })
  const disponiveis = locais.filter(l => l.ativo && (transferencia ? l.saldo !== null : l.saldo === null))
  const origens = disponiveis.filter(l => (l.saldo ?? 0) > 0)
  const podeRegistrar = transferencia ? origens.length > 0 && disponiveis.length >= 2 : disponiveis.length > 0
  return <section className={card}>
    <h2 className="font-bold text-marinho">{transferencia ? 'Transferência interna' : 'Contagem inicial'}</h2>
    {!podeRegistrar ? <p className="text-sm text-slate-600">{transferencia
      ? 'Informe a contagem de dois locais ativos e tenha saldo positivo na origem.'
      : 'Todos os locais ativos já foram contados ou ainda não há locais cadastrados.'}</p> :
      <form action={enviar} className="space-y-3">
        <input type="hidden" name="produtoId" value={produto.id} />
        <div className="grid gap-3 sm:grid-cols-2">
          {transferencia && <label className={texto}>Origem
            <select name="origemId" className={input} value={origem} onChange={e => setOrigem(e.target.value)} required>
              <option value="">Selecione</option>
              {origens.map(l => <option key={l.id} value={l.id}>{l.nome} · {l.codigo}</option>)}
            </select>
          </label>}
          <label className={texto}>{transferencia ? 'Destino' : 'Local da contagem'}
            <select key={origem} name="destinoId" className={input} defaultValue="" required>
              <option value="">Selecione</option>
              {disponiveis.filter(l => l.id !== origem).map(l => <option key={l.id} value={l.id}>{l.nome} · {l.codigo}</option>)}
            </select>
          </label>
          <label className={texto}>{transferencia ? 'Unidades a transferir' : 'Unidades contadas'}
            <input name="quantidade" type="number" className={input} min={transferencia ? 1 : 0} max={1_000_000} step={1} required />
          </label>
          <label className={texto}>Referência (opcional)
            <input name="referencia" className={input} maxLength={120} />
          </label>
        </div>
        <button className={botao} type="submit" disabled={pendente}>{pendente ? 'Registrando…' : transferencia ? 'Registrar transferência' : 'Registrar contagem'}</button>
      </form>}
    {r.mensagem && <p role={r.ok ? 'status' : 'alert'} className={r.ok ? 'text-sm text-emerald-800' : 'text-sm text-red-800'}>{r.mensagem}</p>}
  </section>
}

function FormAjuste({ produto, locais }: { produto: Produto; locais: Local[] }) {
  const pendencia = useRef('')
  const [destino, setDestino] = useState('')
  const [recontagem, setRecontagem] = useState('')
  const [r, enviar, pendente] = useActionState(async (estado: ResultadoMovimentoLocal, form: FormData) => {
    if (!pendencia.current) pendencia.current = crypto.randomUUID()
    form.set('chave', pendencia.current)
    const retorno = await ajustarContagemLocal(estado, form)
    if (retorno.ok) {
      pendencia.current = ''
      setDestino('')
      setRecontagem('')
    }
    return retorno
  }, { ok: false, mensagem: '' })
  const ativos = locais.filter(l => l.ativo && l.saldo !== null)
  const anterior = ativos.find(l => l.id === destino)?.saldo ?? null
  const numero = recontagem !== '' ? Number(recontagem) : NaN
  const delta = anterior !== null && Number.isInteger(numero) && numero >= 0 && numero <= 1_000_000 ? numero - anterior : null
  return <section className={card}>
    <h2 className="font-bold text-marinho">Ajuste por recontagem</h2>
    <p className="text-sm text-slate-600">Registre a quantidade que você contou de novo, não a diferença. A justificativa fica no histórico físico.</p>
    {ativos.length === 0 ? <p className="text-sm text-slate-600">Informe a contagem inicial de um local ativo antes de ajustar.</p> :
      <form action={enviar} className="space-y-3">
        <input type="hidden" name="produtoId" value={produto.id} />
        <input type="hidden" name="saldoAnterior" value={anterior ?? ''} />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={texto}>Local para ajustar
            <select name="destinoId" className={input} value={destino} onChange={e => setDestino(e.target.value)} required>
              <option value="">Selecione</option>
              {ativos.map(l => <option key={l.id} value={l.id}>{l.nome} · {l.codigo}</option>)}
            </select>
          </label>
          <label className={texto}>Quantidade recontada
            <input name="saldoContado" type="number" className={input} min={0} max={1_000_000} step={1} value={recontagem} onChange={e => setRecontagem(e.target.value)} required />
          </label>
          <label className={texto}>Justificativa
            <input name="motivo" className={input} minLength={3} maxLength={200} required />
          </label>
          <label className={texto}>Referência (opcional)
            <input name="referencia" className={input} maxLength={120} />
          </label>
        </div>
        {anterior !== null && <p aria-live="polite" className="text-sm text-slate-700">Saldo antes: {anterior} un.{delta !== null && <> · Diferença: {delta > 0 ? '+' : ''}{delta} un.</>}</p>}
        <button className={botao} type="submit" disabled={pendente || anterior === null || delta === null}>{pendente ? 'Registrando…' : 'Confirmar recontagem'}</button>
      </form>}
    {r.mensagem && <p role={r.ok ? 'status' : 'alert'} className={r.ok ? 'text-sm text-emerald-800' : 'text-sm text-red-800'}>{r.mensagem}</p>}
  </section>
}

export function EstSaldoLocalView({ produtos, produto, dados, dono }: { produtos: Produto[]; produto: Produto | null; dados: Dados | null; dono: boolean }) {
  const oculto = ocultaNome(usePrivacidade().nivel)
  return <div className="space-y-4">
    {!oculto ? <form action="/estoque/locais/saldos" method="get" className={card}>
      <label className={texto} htmlFor="saldo-produto">Produto para consultar</label>
      <div className="flex flex-wrap items-end gap-2">
        <select id="saldo-produto" name="produto" className={input + ' sm:max-w-md'} defaultValue={produto?.id ?? ''} required>
          <option value="">Selecione um produto</option>
          {produtos.map(p => <option key={p.id} value={p.id}>{p.nome}{p.sku_interno ? ' · ' + p.sku_interno : ''}{p.ativo ? '' : ' (inativo)'}</option>)}
        </select>
        <button className={botao} type="submit">Consultar saldo</button>
      </div>
    </form> : <p className="text-sm text-slate-600">Para trocar de produto ou registrar movimentos, desative a máscara de nomes.</p>}
    {!produto ? <p className="text-sm text-slate-600">Selecione um produto do catálogo para consultar os locais.</p> :
      !dados ? <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">O controle físico ainda não foi habilitado neste ambiente.</p> :
        <>
          <section className={card} aria-label="Posição física">
            <h2 className="break-words font-bold text-marinho">Posição física: <Nome>{produto.nome}</Nome></h2>
            {dados.locais.length === 0 && <p className="text-sm text-slate-600">Nenhum local cadastrado.</p>}
            <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {dados.locais.map(l => <div key={l.id} className="min-w-0 break-words rounded-lg border border-slate-200 p-3">
                <dt className={texto}><Nome>{l.nome} · {l.codigo}</Nome>{l.ativo ? '' : ' (inativo)'}</dt>
                <dd className="text-sm text-slate-700">{l.saldo === null ? 'Ainda não contado' : <><Numero>{l.saldo}</Numero> un.</>}</dd>
              </div>)}
            </dl>
          </section>
          {dono && produto.ativo && !oculto && <div className="grid gap-4 lg:grid-cols-2">
            <FormMovimento produto={produto} locais={dados.locais} transferencia={false} />
            <FormMovimento produto={produto} locais={dados.locais} transferencia />
            <FormAjuste produto={produto} locais={dados.locais} />
          </div>}
          {!dono && <p className="text-sm text-slate-600">Só o dono do espaço pode registrar movimentos.</p>}
          {!produto.ativo && <p className="text-sm text-slate-600">Produto inativo. O histórico continua disponível para consulta.</p>}
          <section className={card} aria-label="Histórico físico">
            <h2 className="font-bold text-marinho">Últimos 50 movimentos</h2>
            {!dados.historico.length ? <p className="text-sm text-slate-600">Nenhum movimento registrado.</p> : <ul className="divide-y divide-slate-200">
              {dados.historico.map(h => <li className="break-words py-3 text-sm text-slate-700" key={h.chave}>
                {h.saldoAntes !== null && h.saldoContado !== null ? <>
                  <p className={texto}>Ajuste em <Nome>{h.destino}</Nome> · <Numero>{h.saldoAntes} → {h.saldoContado}</Numero> un.</p>
                  <p>Diferença: <Numero>{h.saldoContado - h.saldoAntes > 0 ? '+' : ''}{h.saldoContado - h.saldoAntes}</Numero> un. · <Nome>{h.motivo}</Nome></p>
                </> : <p className={texto}>{h.origem ? <><Nome>{h.origem}</Nome> → </> : 'Contagem em '}<Nome>{h.destino}</Nome> · <Numero>{h.quantidade}</Numero> un.</p>}
                <p><Numero>{dataBrasilia.format(new Date(h.instante))}</Numero> · <Nome>{h.autor}</Nome>{h.referencia && <> · <Nome>{h.referencia}</Nome></>}</p>
              </li>)}
            </ul>}
          </section>
        </>}
  </div>
}
