'use client'

import { useActionState } from 'react'
import { criarContaCentral, liquidarParcelaCentral, reabrirParcelaSemContaCentral } from '@/actions/central-contas'
import type { ResultadoConta } from '@/lib/central/contas'

const inicial: ResultadoConta = { ok: false, mensagem: '' }
const campo = 'mt-1 block min-h-11 w-full rounded-lg border border-[#8A8270] bg-white px-3 text-sm text-slate-900'

export function FormContaCentral({ chave, hoje }: { chave: string; hoje: string }) {
  const [estado, acao, carregando] = useActionState(criarContaCentral, inicial)
  return (
    <form action={acao} aria-label="Nova conta" className="p-3 sm:p-4">
      <input type="hidden" name="chave" value={estado.proximaChave ?? chave} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-sm font-semibold">Tipo
          <select className={campo} name="tipo" defaultValue="PAGAR"><option value="PAGAR">A pagar</option><option value="RECEBER">A receber</option></select>
        </label>
        <label className="text-sm font-semibold sm:col-span-1 lg:col-span-2">Descrição
          <input className={campo} name="descricao" maxLength={120} placeholder="Ex.: compra de mercadoria" required />
        </label>
        <label className="text-sm font-semibold">Fornecedor ou cliente
          <input className={campo} name="contraparte" maxLength={120} />
        </label>
        <label className="text-sm font-semibold">Categoria
          <input className={campo} name="categoria" maxLength={80} />
        </label>
        <label className="text-sm font-semibold">Data de emissão
          <input className={campo} name="emissao" type="date" defaultValue={hoje} required />
        </label>
        <label className="text-sm font-semibold">Valor total (R$)
          <input className={campo} name="valor" inputMode="decimal" placeholder="1.234,56" maxLength={20} required />
        </label>
        <label className="text-sm font-semibold">Prazo em dias
          <input className={campo} name="prazos" placeholder="30/60/90" defaultValue="0" required />
          <span className="pt-1 text-xs font-normal text-[#5B6472]">Use 0 para o mesmo dia; separe parcelas por /.</span>
        </label>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={carregando} className="min-h-11 rounded-[10px] bg-marinho px-4 text-sm font-bold text-white disabled:opacity-50">
          {carregando ? 'Salvando…' : 'Cadastrar conta'}
        </button>
        {estado.mensagem && <p role={estado.ok ? 'status' : 'alert'} className={estado.ok ? 'text-sm text-emerald-800' : 'text-sm text-red-800'}>{estado.mensagem}</p>}
      </div>
    </form>
  )
}

export function BaixarParcela({ id, tipo, bancos, hoje }: { id: string; tipo: 'PAGAR' | 'RECEBER'; bancos: { id: string; nome: string }[]; hoje: string }) {
  const [estado, acao, carregando] = useActionState(liquidarParcelaCentral, inicial)
  return (
    <form action={acao}>
      <input name="parcela" value={id} type="hidden" />
      <label className="mb-2 block text-xs text-[#3B4656]">Data do {tipo === 'PAGAR' ? 'pagamento' : 'recebimento'}
        <input name="data" type="date" defaultValue={hoje} max={hoje} required className={campo} />
      </label>
      {bancos.length > 0 && <label className="mb-2 block text-xs text-[#3B4656]">Conta bancária (opcional)
        <select name="conta_bancaria" className={campo} defaultValue="">
          <option value="">Não alterar saldo</option>
          {bancos.map(b => <option key={b.id} value={b.id}>{b.nome}</option>)}
        </select>
      </label>}
      <button type="submit" disabled={carregando} className="min-h-11 rounded-lg border border-[#8A8270] px-2 text-sm font-semibold text-marinho hover:bg-slate-50 disabled:opacity-50">
        {carregando ? 'Salvando…' : tipo === 'PAGAR' ? 'Marcar paga' : 'Marcar recebida'}
      </button>
      {estado.mensagem && !estado.ok && <p role="alert" className="mt-1 text-xs text-red-800">{estado.mensagem}</p>}
      {estado.aviso && <p role="alert" className="mt-1 text-xs font-semibold text-amber-900">{estado.aviso}</p>}
    </form>
  )
}

export function ReabrirParcelaSemConta({ id, data, versao }: { id: string; data: string; versao: number }) {
  const [estado, acao, carregando] = useActionState(reabrirParcelaSemContaCentral, inicial)
  return (
    <form action={acao} aria-label="Reabrir baixa sem conta">
      <input name="parcela" value={id} type="hidden" />
      <input name="liquidada_em" value={data} type="hidden" />
      <input name="versao" value={versao} type="hidden" />
      <p className="mb-2 text-xs text-[#3B4656]">A parcela volta a ficar em aberto. Nenhum saldo bancário será alterado.</p>
      <label className="mb-2 block text-xs font-semibold text-[#3B4656]">Motivo da reabertura
        <input className={campo} name="motivo" required minLength={3} maxLength={120} />
      </label>
      <button type="submit" disabled={carregando} className="min-h-11 rounded-lg border border-[#8A8270] px-2 text-sm font-semibold text-marinho hover:bg-slate-50 disabled:opacity-50">
        {carregando ? 'Reabrindo…' : 'Confirmar reabertura'}
      </button>
      {estado.mensagem && <p role={estado.ok ? 'status' : 'alert'} className={estado.ok ? 'mt-1 text-xs text-emerald-800' : 'mt-1 text-xs text-red-800'}>{estado.mensagem}</p>}
    </form>
  )
}
