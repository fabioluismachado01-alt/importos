'use client'
import { useActionState } from 'react'
import { cadastrarMentoria,registrarAulaMentoria,vincularVendaMentoria } from '@/actions/mentorias'
import { LIMITE_ANOTACOES_MENTORIA,limiteAulas } from '@/lib/central/mentorias'
const inicial={ok:false,mensagem:''}
const campo='mt-1 block w-full min-w-0 rounded-lg border border-[#8A8270] px-3 py-2 text-base font-normal'
const botao='rounded-[10px] bg-marinho px-3 py-2 text-sm font-semibold text-white disabled:opacity-50'
export function CadastroMentoria({hoje}:{hoje:string}){
 const [e,acao,pendente]=useActionState(cadastrarMentoria,inicial)
 return <form action={acao} className="space-y-3 rounded-[14px] border border-[#E7E1D2] bg-white p-4 sm:p-6">
  <h2 className="text-lg font-bold text-marinho">Cadastrar aluno</h2>
  <p className="text-sm text-[#5B6472]">Mentoria: 6 aulas e 1 ano de acesso. Bolsista da Camila: aulas gratuitas e 45 dias de acesso, incluindo o dia de início.</p>
  <div className="grid gap-3 sm:grid-cols-3">
   <label className="min-w-0 text-sm font-semibold">Nome<input className={campo} name="nome" minLength={2} maxLength={120} required/></label>
   <label className="min-w-0 text-sm font-semibold">Modalidade<select className={campo} name="modalidade" defaultValue="MENTORIA"><option value="MENTORIA">Mentoria</option><option value="BOLSISTA_CAMILA">Bolsista da Camila</option></select></label>
   <label className="min-w-0 text-sm font-semibold">Início<input className={campo} type="date" name="inicio" defaultValue={hoje} required/></label>
  </div>
  <button className={botao} type="submit" disabled={pendente}>{pendente?'Cadastrando…':'Cadastrar aluno'}</button>
  {e.mensagem&&<p role={e.ok?'status':'alert'} className={e.ok?'text-sm text-emerald-800':'text-sm text-rose-800'}>{e.mensagem}</p>}
 </form>
}

export function ContadorMentoria({id,modalidade,aulas,inicio,hoje,anotacoesDisponiveis}:{id:string;modalidade:string;aulas:number;inicio:string;hoje:string;anotacoesDisponiveis:boolean}){
 const [e,acao,pendente]=useActionState(registrarAulaMentoria,inicial)
 const limite=limiteAulas(modalidade)
 const aberto=limite===null||aulas<limite
 return <div className="mt-3 space-y-2">
  <p className="text-sm font-semibold text-marinho">{limite===null?aulas+(aulas===1?' aula gratuita realizada':' aulas gratuitas realizadas'):aulas+' de '+limite+' aulas realizadas'}</p>
  {aberto&&inicio<=hoje&&<details className="rounded-lg border border-slate-200 p-3">
   <summary className="cursor-pointer text-sm font-semibold text-marinho">Registrar próxima aula</summary>
   <form action={acao} className="mt-3 space-y-3">
    <input type="hidden" name="id" value={id}/><input type="hidden" name="aulas" value={aulas}/>
    <label className="block min-w-0 text-sm font-semibold">Data da aula<input className={campo} type="date" name="data" min={inicio} max={hoje} defaultValue={hoje} required/></label>
    <label className="block min-w-0 text-sm font-semibold">Tema da aula<input className={campo} name="tema" minLength={2} maxLength={120} placeholder="Ex.: Revisão do cálculo de custos" required/></label>
     {anotacoesDisponiveis?<label className="block min-w-0 text-sm font-semibold">Anotações (opcional)
      <textarea className={campo} name="anotacoes" maxLength={LIMITE_ANOTACOES_MENTORIA} rows={3} placeholder="Ex.: Revisar o exercício na próxima aula"/>
     </label>:<p className="text-xs text-[#5B6472]">Anotações indisponíveis nesta versão do banco. Data e tema continuam disponíveis.</p>}
    <p className="text-xs text-[#5B6472]">Não inclua informações pessoais ou sensíveis.</p>
    <button className={botao} type="submit" disabled={pendente}>{pendente?'Registrando…':'Salvar aula'}</button>
   </form>
  </details>}
  {aberto&&inicio>hoje&&<p className="text-xs text-[#5B6472]">Disponível na data de início.</p>}
  {e.mensagem&&<p role={e.ok?'status':'alert'} className={e.ok?'text-sm text-emerald-800':'text-sm text-rose-800'}>{e.mensagem}</p>}
 </div>
}

export function VendaMentoria({alunoId,hoje,vinculada}:{alunoId:string;hoje:string;vinculada:boolean}){
 const [e,acao,pendente]=useActionState(vincularVendaMentoria,inicial)
 if(vinculada)return <p className="mt-3 text-sm font-semibold text-emerald-800">Venda vinculada ao contas a receber.</p>
 return <details className="mt-3 rounded-lg border border-slate-200 p-3">
  <summary className="cursor-pointer text-sm font-semibold text-marinho">Vincular venda ao contas a receber</summary>
  <form action={acao} className="mt-3 space-y-3">
   <input type="hidden" name="alunoId" value={alunoId}/>
   <label className="block min-w-0 text-sm font-semibold">Data da venda<input type="date" name="emissao" className={campo} defaultValue={hoje} max={hoje} required/></label>
   <label className="block min-w-0 text-sm font-semibold">Valor total (R$)<input name="valor" inputMode="decimal" className={campo} maxLength={18} placeholder="Ex.: 1.200,00" required/></label>
   <label className="block min-w-0 text-sm font-semibold">Prazos em dias<input name="prazos" className={campo} maxLength={360} placeholder="Ex.: 0/30/60" aria-describedby={alunoId+'-prazos'} required/></label>
   <p id={alunoId+'-prazos'} className="text-xs text-[#5B6472]">Use dias a partir da data da venda (0 = mesmo dia). O Financeiro recebe apenas uma descrição genérica, sem nome, e não registra pagamento.</p>
   <button type="submit" className={botao} disabled={pendente}>{pendente?'Vinculando…':'Criar contas a receber'}</button>
   {e.mensagem&&<p role={e.ok?'status':'alert'} className={e.ok?'text-sm text-emerald-800':'text-sm text-rose-800'}>{e.mensagem}</p>}
  </form>
 </details>
}
