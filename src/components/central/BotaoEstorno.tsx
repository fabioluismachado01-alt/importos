'use client'

import { useActionState } from 'react'
import { estornarMovimentoCaixa, estornarMovimentoEstoque, estornarTransferenciaCaixa } from '@/actions/central-estornos'
import type { ResultadoConta } from '@/lib/central/contas'

const acoes = { caixa: estornarMovimentoCaixa, transferencia: estornarTransferenciaCaixa, estoque: estornarMovimentoEstoque } as const
const inicial: ResultadoConta = { ok: false, mensagem: '' }
const campo = 'mt-1 block min-h-11 w-full rounded-lg border border-slate-400 bg-white px-3 text-sm'

/** Estorno por lançamento inverso: o original fica no histórico. */
export function BotaoEstorno({ tipo, id, hoje, minimo }: { tipo: keyof typeof acoes; id: string; hoje: string; minimo: string }) {
  const [estado, acao, pendente] = useActionState(acoes[tipo], inicial)
  if (estado.ok) return <div className="text-xs">
    <p role="status" className="font-semibold text-emerald-800">{estado.mensagem}</p>
    {estado.aviso && <p role="alert" className="font-semibold text-amber-900">{estado.aviso}</p>}
  </div>
  return <details className="text-xs">
    <summary className="cursor-pointer font-semibold text-marinho">Estornar</summary>
    <form action={acao} className="mt-2 space-y-2 rounded-lg border border-slate-200 p-2">
      <input type="hidden" name="id" value={id} />
      <label className="block font-semibold">Data do estorno<input name="data" type="date" defaultValue={hoje} min={minimo} max={hoje} required className={campo} /></label>
      <label className="block font-semibold">Motivo<input name="motivo" minLength={3} maxLength={120} required className={campo} placeholder="Ex.: lançado na conta errada" /></label>
      <p className="text-slate-600">Gera um lançamento inverso. Nada é apagado.</p>
      <button type="submit" disabled={pendente} className="min-h-11 rounded-lg border border-red-700 px-3 font-bold text-red-800 disabled:opacity-50">{pendente ? 'Estornando…' : 'Confirmar estorno'}</button>
      {estado.mensagem && <p role="alert" className="text-red-800">{estado.mensagem}</p>}
    </form>
  </details>
}
