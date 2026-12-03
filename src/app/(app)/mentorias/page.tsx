import type { Prisma } from '@prisma/client'
import { notFound } from 'next/navigation'
import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { CadastroMentoria,ContadorMentoria,VendaMentoria } from '@/components/mentorias/FormsMentorias'
import { diasRestantesMentoria,DIAS_ALERTA_MENTORIA,hojeMentoria } from '@/lib/central/mentorias'
import { colunaAnotacoesMentoriaAusente,donoMentorias,mentoriasHabilitadas,recebiveisMentoriaHabilitados,tabelaVendaMentoriaAusente } from '@/lib/central/mentorias-server'

export const metadata={title:'Mentorias'}
const exibir=(d:Date)=>d.toISOString().slice(0,10).split('-').reverse().join('/')
export default async function Page(){
 const {workspaceId,user}=await getAuthContext()
 if(!await donoMentorias(prisma,workspaceId,user.id))notFound()
 const habilitado=mentoriasHabilitadas()
 const hoje=hojeMentoria()
 const consulta={
  where:{workspace_id:workspaceId,workspace:{ativo:true,membros:{some:{user_id:user.id,role:'OWNER'}}}},
  orderBy:[{fim:'desc'},{id:'asc'}],take:100,
 } satisfies Prisma.men_alunoFindManyArgs
 const campos={id:true,nome:true,modalidade:true,inicio:true,fim:true,aulas:true} as const
 const aulaBase={numero:true,data:true,tema:true} as const
 const {alunos,anotacoesDisponiveis}=habilitado?await prisma.men_aluno.findMany({
  ...consulta,select:{...campos,historico:{orderBy:{numero:'asc'},select:{...aulaBase,anotacoes:true}}},
 }).then(alunos=>({alunos,anotacoesDisponiveis:true})).catch(async (erro:unknown)=>{
  if(!colunaAnotacoesMentoriaAusente(erro))throw erro
  const base=await prisma.men_aluno.findMany({...consulta,select:{...campos,historico:{orderBy:{numero:'asc'},select:aulaBase}}})
  return {alunos:base.map(a=>({...a,historico:a.historico.map(h=>({...h,anotacoes:null}))})),anotacoesDisponiveis:false}
 }):{alunos:[],anotacoesDisponiveis:false}
 const habilitaVendas=recebiveisMentoriaHabilitados()
 const mentorados=alunos.filter(a=>a.modalidade==='MENTORIA').map(a=>a.id)
 const vendas=habilitaVendas&&mentorados.length?await prisma.men_venda.findMany({
  where:{workspace_id:workspaceId,aluno_id:{in:mentorados},aluno:{workspace:{ativo:true,membros:{some:{user_id:user.id,role:'OWNER'}}}}},
  select:{aluno_id:true},
 }).catch((erro:unknown)=>{if(tabelaVendaMentoriaAusente(erro))return null;throw erro}):[]
 const comVenda=new Set(vendas?.map(v=>v.aluno_id)??[])
 return <div className="space-y-5 pb-6">
  <header className="rounded-3xl border-t-2 border-ouro bg-marinho p-5 text-white sm:p-7">
   <p className="text-xs font-bold uppercase tracking-widest text-ouro">Acesso privado</p>
   <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Mentorias e bolsistas</h1>
   <p className="mt-2 text-sm text-slate-200">Acompanhe alunos, aulas realizadas e o último dia de acesso.</p>
  </header>
  {!habilitado?<section className="rounded-2xl border border-[#E7E1D2] bg-white p-5">
   <h2 className="font-bold text-marinho">Cadastro indisponível nesta prévia</h2>
   <p className="mt-2 text-sm text-slate-700">O cadastro e o histórico só ficam disponíveis em ambiente habilitado. Nenhum dado pessoal foi carregado.</p>
  </section>:<>
   <CadastroMentoria hoje={hoje.toISOString().slice(0,10)}/>
   <section className="space-y-3" aria-label="Alunos cadastrados">
    <h2 className="text-lg font-bold text-marinho">Alunos cadastrados</h2>
    {!alunos.length?<p className="rounded-xl bg-white p-4 text-sm">Ainda não há alunos cadastrados.</p>:<>
     {alunos.length===100&&<p className="text-sm text-slate-600">Exibindo até 100 alunos pela data de encerramento.</p>}
     <ul className="grid gap-3 sm:grid-cols-2">{alunos.map(a=>{
      const dias=diasRestantesMentoria(a.fim,hoje)
      const estado=dias<0?'Encerrado':a.inicio>hoje?'Programado':dias===0?'Último dia de acesso':dias<=DIAS_ALERTA_MENTORIA?'Encerra em '+dias+(dias===1?' dia':' dias'):'Ativo'
      return <li key={a.id} className="min-w-0 rounded-xl border border-[#E7E1D2] bg-white p-4">
       <p className="text-xs font-semibold text-slate-600">{a.modalidade==='MENTORIA'?'Mentoria':'Bolsista da Camila'}</p>
       <h3 className="break-words text-lg font-bold text-marinho">{a.nome}</h3>
       <p className="mt-1 text-sm">{exibir(a.inicio)} a {exibir(a.fim)}</p>
       <p className={dias>=0&&dias<=DIAS_ALERTA_MENTORIA?'mt-1 text-sm font-bold text-amber-800':'mt-1 text-sm text-slate-700'}>{estado}</p>
       {a.modalidade==='MENTORIA'&&<>
        <ContadorMentoria id={a.id} aulas={a.aulas} anotacoesDisponiveis={anotacoesDisponiveis} inicio={a.inicio.toISOString().slice(0,10)} hoje={hoje.toISOString().slice(0,10)}/>
        {habilitaVendas&&(vendas===null?<p className="mt-2 text-xs text-slate-600">Vínculo de venda indisponível nesta versão do banco.</p>:<VendaMentoria alunoId={a.id} hoje={hoje.toISOString().slice(0,10)} vinculada={comVenda.has(a.id)}/>)}
        {a.aulas>a.historico.length&&<p className="mt-2 text-xs text-slate-600">Aulas já contabilizadas sem registro de data e tema: {a.aulas-a.historico.length}.</p>}
        {a.historico.length>0&&<details className="mt-3 rounded-lg bg-[#F6F3EC] p-3">
         <summary className="cursor-pointer text-sm font-semibold text-marinho">Histórico de aulas</summary>
         <ol className="mt-2 divide-y divide-slate-200 text-sm">{a.historico.map(h=><li className="break-words py-2" key={h.numero}>
          <p className="font-semibold text-marinho">Aula {h.numero} · {exibir(h.data)}</p><p>{h.tema}</p>
          {h.anotacoes&&<details className="mt-1 text-xs text-slate-700">
           <summary className="cursor-pointer font-semibold">Anotação da aula</summary>
           <p className="mt-1 whitespace-pre-wrap break-words">{h.anotacoes}</p>
          </details>}
         </li>)}</ol>
        </details>}
       </>}
      </li>
     })}</ul>
    </>}
   </section>
  </>}
 </div>
}
