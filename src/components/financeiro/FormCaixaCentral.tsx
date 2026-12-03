'use client'

import { useActionState } from 'react'
import { criarCaixaCentral, registrarRendimentoCentral, transferirCaixaCentral } from '@/actions/central-caixa'
import type { ResultadoConta } from '@/lib/central/contas'

const inicial: ResultadoConta = { ok: false, mensagem: '' }
const tela = 'space-y-3 rounded-[14px] border border-[#E7E1D2] bg-white p-4 sm:p-5'
const campo = 'mt-1 block min-h-11 w-full rounded-lg border border-[#8A8270] bg-white px-3 text-sm'
const botão = 'min-h-11 rounded-[10px] bg-marinho px-4 text-sm font-bold text-white disabled:opacity-50'

function Retorno({ estado }: { estado: ResultadoConta }) {
  if (!estado.mensagem) return null
  return <>
    <p role={estado.ok ? 'status' : 'alert'} className={estado.ok ? 'text-sm text-emerald-800' : 'text-sm text-red-800'}>{estado.mensagem}</p>
    {estado.aviso && <p role="alert" className="text-sm font-semibold text-amber-900">{estado.aviso}</p>}
  </>
}

export function FormNovoCaixa({ hoje }: { hoje: string }) {
  const [estado, acao, pendente] = useActionState(criarCaixaCentral, inicial)
  return <form action={acao} className={tela}>
    <h2 className="text-lg font-bold text-marinho">Nova conta</h2>
    <label className="block text-sm font-semibold">Nome da conta<input name="nome" required maxLength={80} className={campo} placeholder="Ex.: Inter Investimentos" /></label>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm font-semibold">Banco<select name="banco" className={campo}><option value="BRADESCO">Bradesco</option><option value="INTER">Inter</option><option value="OUTRO">Outro banco</option></select></label>
      <label className="text-sm font-semibold">Tipo de conta<select name="tipo" className={campo}><option value="CORRENTE">Conta corrente</option><option value="INVESTIMENTO">Investimento</option></select></label>
      <label className="text-sm font-semibold">Data de abertura<input name="abertura" type="date" defaultValue={hoje} max={hoje} required className={campo} /></label>
      <label className="text-sm font-semibold">Saldo de abertura (R$)<input name="total" inputMode="decimal" maxLength={24} placeholder="0,00" required className={campo} /></label>
    </div>
    <button className={botão} disabled={pendente}>{pendente ? 'Cadastrando…' : 'Cadastrar conta bancária'}</button>
    <Retorno estado={estado} />
  </form>
}

export function FormTransferenciaCaixa({ contas, chave, hoje }: { contas: { id: string; nome: string }[]; chave: string; hoje: string }) {
  const [estado, acao, pendente] = useActionState(transferirCaixaCentral, inicial)
  return <form action={acao} className={tela}>
    <h2 className="text-lg font-bold text-marinho">Transferência interna</h2>
    <p className="text-sm text-[#3B4656]">Registra a saída e a entrada na Central. Nenhum dinheiro é movimentado no banco.</p>
    {contas.length < 2 ? <p className="text-sm text-[#5B6472]">Cadastre ao menos duas contas para registrar uma transferência.</p> : <>
      <input name="chave" type="hidden" value={estado.proximaChave ?? chave} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold">Conta de origem<select name="origem_id" defaultValue="" required className={campo}><option value="" disabled>Selecione</option>{contas.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
        <label className="text-sm font-semibold">Conta de destino<select name="destino_id" defaultValue="" required className={campo}><option value="" disabled>Selecione</option>{contas.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
        <label className="text-sm font-semibold">Valor (R$)<input name="valor" inputMode="decimal" placeholder="0,00" required maxLength={24} className={campo} /></label>
        <label className="text-sm font-semibold">Data<input name="data" type="date" defaultValue={hoje} max={hoje} required className={campo} /></label>
        <label className="text-sm font-semibold">Descrição opcional<input name="descricao" maxLength={120} className={campo} /></label>
      </div>
      <button className={botão} disabled={pendente}>{pendente ? 'Registrando…' : 'Registrar transferência'}</button>
      <Retorno estado={estado} />
    </>}
  </form>
}


export function FormRendimentoCaixa({ contas, chave, hoje }: { contas: { id: string; nome: string }[]; chave: string; hoje: string }) {
  const [estado, acao, pendente] = useActionState(registrarRendimentoCentral, inicial)
  return <form action={acao} className={tela}>
    <h2 className="text-lg font-bold text-marinho">Rendimento de investimento</h2>
    <p className="text-sm text-[#3B4656]">Informe o valor já creditado pelo banco. A Central não busca rendimentos automaticamente.</p>
    {contas.length === 0 ? <p className="text-sm text-[#5B6472]">Cadastre uma conta de investimento para lançar rendimentos.</p> : <>
      <input name="chave" type="hidden" value={estado.proximaChave ?? chave} />
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm font-semibold">Investimento<select name="conta_id" defaultValue="" required className={campo}><option value="" disabled>Selecione</option>{contas.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
        <label className="text-sm font-semibold">Valor do rendimento (R$)<input name="valor" inputMode="decimal" required maxLength={24} placeholder="0,00" className={campo} /></label>
        <label className="text-sm font-semibold">Data do crédito<input name="data" type="date" defaultValue={hoje} max={hoje} required className={campo} /></label>
        <label className="text-sm font-semibold">Descrição opcional<input name="descricao" maxLength={120} className={campo} /></label>
      </div>
      <button className={botão} disabled={pendente}>{pendente ? 'Registrando…' : 'Registrar rendimento'}</button>
      <Retorno estado={estado} />
    </>}
  </form>
}
