'use client'

import { useActionState, useState } from 'react'
import { registrarMovimentoEstoque } from '@/actions/central-estoque'
import type { ResultadoConta } from '@/lib/central/contas'
import type { TipoEstoque } from '@/lib/central/estoque'

const inicial: ResultadoConta = { ok: false, mensagem: '' }
const campo = 'mt-1 block min-h-11 w-full rounded-lg border border-[#8A8270] bg-white px-3 text-sm text-slate-900'

export function FormMovimentoEstoque({ chave, produtos, hoje }: { chave: string; produtos: { id: string; nome: string; sku: string | null }[]; hoje: string }) {
  const [estado, acao, pendente] = useActionState(registrarMovimentoEstoque, inicial)
  const [tipo, setTipo] = useState<TipoEstoque>('ENTRADA')
  return <form action={acao} className="space-y-4 rounded-[14px] border border-[#E7E1D2] bg-white p-4 sm:p-6">
    <h2 className="text-lg font-bold text-marinho">Registrar movimentação</h2>
    <input type="hidden" name="chave" value={estado.proximaChave ?? chave} />
    {produtos.length ? <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-sm font-semibold lg:col-span-2">Produto / SKU
          <select name="produto_id" defaultValue="" className={campo} required><option value="">Selecione um produto</option>
            {produtos.map(p => <option value={p.id} key={p.id}>{p.sku ? p.sku + ' · ' : ''}{p.nome}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold">Tipo
          <select name="tipo" value={tipo} onChange={e => setTipo(e.target.value as TipoEstoque)} className={campo}>
            <option value="ENTRADA">Entrada</option><option value="SAIDA">Saída</option><option value="INVENTARIO">Contagem de inventário</option><option value="SALDO_INICIAL">Saldo inicial (abertura)</option>
          </select>
        </label>
        <label className="text-sm font-semibold">{tipo === 'INVENTARIO' ? 'Quantidade contada' : 'Unidades do movimento'}
          <input name="quantidade" className={campo} type="number" min={tipo === 'INVENTARIO' ? 0 : 1} max={1000000} step={1} required />
        </label>
        {tipo !== 'SAIDA' && <label className="text-sm font-semibold">Custo unitário das unidades novas (R$)
          <input name="custo" className={campo} maxLength={25} inputMode="decimal" placeholder="Ex.: 12,3456" required={tipo === 'ENTRADA' || tipo === 'SALDO_INICIAL'} />
          {tipo === 'INVENTARIO' && <span className="text-xs text-[#5B6472]">Obrigatório se a contagem aumentar o saldo.</span>}
          {tipo === 'SALDO_INICIAL' && <span className="text-xs text-[#5B6472]">Use a data do saldo (ex.: último dia do mês anterior) para baixar as vendas do mês corrente.</span>}
        </label>}
        <label className="text-sm font-semibold">Data do movimento
          <input name="data" type="date" className={campo} defaultValue={hoje} max={hoje} required />
        </label>
        <label className="text-sm font-semibold">Motivo ou referência
          <input name="observacao" className={campo} maxLength={160} placeholder="Ex.: compra ou contagem física" required />
        </label>
      </div>
      <button type="submit" disabled={pendente} className="min-h-11 rounded-[10px] bg-marinho px-4 text-sm font-bold text-white disabled:opacity-50">
        {pendente ? 'Registrando…' : 'Registrar movimento'}
      </button>
      {estado.mensagem && <p role={estado.ok ? 'status' : 'alert'} className={estado.ok ? 'text-sm text-emerald-800' : 'text-sm text-red-800'}>{estado.mensagem}</p>}
    </> : <p className="text-sm text-[#5B6472]">Cadastre ou ative um produto no catálogo para começar.</p>}
  </form>
}
