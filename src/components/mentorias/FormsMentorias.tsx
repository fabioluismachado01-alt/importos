'use client'
import { useActionState } from 'react'
import { cadastrarMentoria,registrarAulaMentoria } from '@/actions/mentorias'
import { LIMITE_ANOTACOES_MENTORIA,LIMITE_AULAS_MENTORIA } from '@/lib/central/mentorias'
const inicial={ok:false,mensagem:''}
const campo='mt-1 block w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-base font-normal'
const botao='rounded-lg bg-marinho px-3 py-2 text-sm font-semibold text-white disabled:opacity-50'
export function CadastroMentoria({hoje}:{hoje:string}){
 const [e,acao,pendente]=useActionState(cadastrarMentoria,inicial)
 return <form action={acao} className="space-y-3 rounded-2xl border border-[#E7E1D2] bg-white p-4 sm:p-6">
  <h2 className="text-lg font-bold text-marinho">Cadastrar aluno</h2>
  <p className="text-sm text-slate-600">Mentoria: 6 aulas e 1 ano de acesso. Bolsista da Camila: 45 dias de acesso, incluindo o dia de início.</p>
  <div className="grid gap-3 sm:grid-cols-3">
   <label className="min-w-0 text-sm font-semibold">Nome<input className={campo} name="nome" minLength={2} maxLength={120} required/></label>
   <label className="min-w-0 text-sm font-semibold">Modalidade<select className={campo} name="modalidade" defaultValue="MENTORIA"><option value="MENTORIA">Mentoria</option><option value="BOLSISTA_CAMILA">Bolsista da Camila</option></select></label>
   <label className="min-w-0 text-sm font-semibold">Início<input className={campo} type="date" name="inicio" defaultValue={hoje} required/></label>
  </div>
  <button className={botao} type="submit" disabled={pendente}>{pendente?'Cadastrando…':'Cadastrar aluno'}</button>
  {e.mensagem&&<p role={e.ok?'status':'alert'} className={e.ok?'text-sm text-emerald-800':'text-sm text-rose-800'}>{e.mensagem}</p>}
 </form>
}

export function ContadorMentoria({id,aulas,inicio,hoje,anotacoesDisponiveis}:{id:string;aulas:number;inicio:string;hoje:string;anotacoesDisponiveis:boolean}){
 const [e,acao,pendente]=useActionState(registrarAulaMentoria,inicial)
 return <div className="mt-3 space-y-2">
  <p className="text-sm font-semibold text-marinho">{aulas} de {LIMITE_AULAS_MENTORIA} aulas realizadas</p>
  {aulas<LIMITE_AULAS_MENTORIA&&inicio<=hoje&&<details className="rounded-lg border border-slate-200 p-3">
   <summary className="cursor-pointer text-sm font-semibold text-marinho">Registrar próxima aula</summary>
   <form action={acao} className="mt-3 space-y-3">
    <input type="hidden" name="id" value={id}/><input type="hidden" name="aulas" value={aulas}/>
    <label className="block min-w-0 text-sm font-semibold">Data da aula<input className={campo} type="date" name="data" min={inicio} max={hoje} defaultValue={hoje} required/></label>
    <label className="block min-w-0 text-sm font-semibold">Tema da aula<input className={campo} name="tema" minLength={2} maxLength={120} placeholder="Ex.: Revisão do cálculo de custos" required/></label>
     {anotacoesDisponiveis?<label className="block min-w-0 text-sm font-semibold">Anotações (opcional)
      <textarea className={campo} name="anotacoes" maxLength={LIMITE_ANOTACOES_MENTORIA} rows={3} placeholder="Ex.: Revisar o exercício na próxima aula"/>
     </label>:<p className="text-xs text-slate-600">Anotações indisponíveis nesta versão do banco. Data e tema continuam disponíveis.</p>}
    <p className="text-xs text-slate-600">Não inclua informações pessoais ou sensíveis.</p>
    <button className={botao} type="submit" disabled={pendente}>{pendente?'Registrando…':'Salvar aula'}</button>
   </form>
  </details>}
  {aulas<LIMITE_AULAS_MENTORIA&&inicio>hoje&&<p className="text-xs text-slate-600">Disponível na data de início da mentoria.</p>}
  {e.mensagem&&<p role={e.ok?'status':'alert'} className={e.ok?'text-sm text-emerald-800':'text-sm text-rose-800'}>{e.mensagem}</p>}
 </div>
}
