import type { Prisma } from '@prisma/client'
import { notFound } from 'next/navigation'
import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { CadastroMentoria,ContadorMentoria,VendaMentoria } from '@/components/mentorias/FormsMentorias'
import { diasRestantesMentoria,DIAS_ALERTA_MENTORIA,hojeMentoria,limiteAulas } from '@/lib/central/mentorias'
import { colunaAnotacoesMentoriaAusente,donoMentorias,mentoriasHabilitadas,recebiveisMentoriaHabilitados,tabelaVendaMentoriaAusente } from '@/lib/central/mentorias-server'
import { Nome } from '@/components/privacidade/Privacidade'
import { Quantidade } from '@/components/central/Numeros'
import { CabecalhoTela, Cartao, FOCO_CLARO, GradeKpi, KpiCockpit, PainelCockpit, Selo, TabelaERP } from '@/components/central/ui'
import { EmPreparacao } from '@/components/mentorias/EmPreparacao'

export const metadata={title:'Mentorias'}
const exibir=(d:Date)=>d.toISOString().slice(0,10).split('-').reverse().join('/')
export default async function Page(){
 const {workspaceId,user}=await getAuthContext()
 if(!await donoMentorias(prisma,workspaceId,user.id))notFound()
 const habilitado=mentoriasHabilitadas()
 if(!habilitado)return <EmPreparacao/>
 const hoje=hojeMentoria()
 const consulta={
  where:{workspace_id:workspaceId,workspace:{ativo:true,membros:{some:{user_id:user.id,role:'OWNER'}}}},
  orderBy:[{fim:'desc'},{id:'asc'}],take:100,
 } satisfies Prisma.men_alunoFindManyArgs
 const campos={id:true,nome:true,modalidade:true,inicio:true,fim:true} as const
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
 const status=(a:{inicio:Date;fim:Date})=>{
  const dias=diasRestantesMentoria(a.fim,hoje)
  if(dias<0)return {texto:'Encerrado',tom:'neutro' as const,dias}
  if(a.inicio>hoje)return {texto:'Programado',tom:'info' as const,dias}
  if(dias===0)return {texto:'Último dia de acesso',tom:'negativo' as const,dias}
  if(dias<=DIAS_ALERTA_MENTORIA)return {texto:'Encerra em '+dias+(dias===1?' dia':' dias'),tom:'atencao' as const,dias}
  return {texto:'Ativo',tom:'positivo' as const,dias}
 }
 const linhas=alunos.map(a=>({...a,st:status(a)}))
 const ativos=linhas.filter(a=>a.st.dias>=0&&a.inicio<=hoje).length
 const encerrando=linhas.filter(a=>a.st.tom==='atencao'||a.st.tom==='negativo').length
 const aulas=linhas.reduce((s,a)=>s+a.historico.length,0)
 const bolsistas=linhas.filter(a=>a.modalidade!=='MENTORIA'&&a.st.dias>=0).length
 const hojeIso=hoje.toISOString().slice(0,10)
 return <div className="space-y-5 pb-6">
  <CabecalhoTela area="Mentorias · Acesso privado" titulo="Mentorias e bolsistas" descricao="Alunos, aulas realizadas e o último dia de acesso ao grupo." />
  <PainelCockpit aria-label="Resumo das mentorias">
   <GradeKpi>
    <KpiCockpit rotulo="Alunos ativos" destaque tom="ouro" valor={<Quantidade valor={ativos} animar="mentorias:ativos"/>} detalhe="Com acesso hoje"/>
    <KpiCockpit rotulo="Encerram em 7 dias" tom={encerrando?'negativo':'normal'} valor={<Quantidade valor={encerrando} animar="mentorias:encerrando"/>} detalhe="Conferir remoção do grupo"/>
    <KpiCockpit rotulo="Bolsistas ativas" valor={<Quantidade valor={bolsistas} animar="mentorias:bolsistas"/>} detalhe="Camila · 45 dias"/>
    <KpiCockpit rotulo="Aulas registradas" valor={<Quantidade valor={aulas} animar="mentorias:aulas"/>} detalhe="Todos os alunos listados"/>
   </GradeKpi>
  </PainelCockpit>
  <details className="group rounded-[14px] border border-[#E7E1D2] bg-white">
   <summary className={'flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-[14px] px-4 text-sm font-semibold text-[#0B1F3A] sm:px-5 '+FOCO_CLARO}>
    Cadastrar aluno <span aria-hidden="true" className="text-[#7A5E0C] transition-transform duration-150 group-open:rotate-45">+</span>
   </summary>
   <div className="border-t border-[#EFE9DA] p-1"><CadastroMentoria hoje={hojeIso}/></div>
  </details>
  <Cartao titulo="Alunos cadastrados" descricao={alunos.length===100?'Exibindo até 100 alunos, pela data de encerramento.':'Pela data de encerramento, mais recente primeiro.'}>
   {!alunos.length?<p className="text-sm text-[#5B6472]">Ainda não há alunos. Use “Cadastrar aluno” acima.</p>:
   <TabelaERP rotulo="Alunos cadastrados" alturaMax="40rem">
    <thead><tr><th>Aluno</th><th>Modalidade</th><th>Início</th><th>Fim do acesso</th><th>Situação</th><th>Aulas</th><th>Ações</th></tr></thead>
    <tbody>{linhas.map(a=>{
     const limite=limiteAulas(a.modalidade)
     return <tr key={a.id}>
      <td className="min-w-[10rem] font-semibold text-[#0B1F3A]"><Nome>{a.nome}</Nome></td>
      <td className="whitespace-nowrap">{a.modalidade==='MENTORIA'?'Mentoria':'Bolsista da Camila'}</td>
      <td className="num whitespace-nowrap">{exibir(a.inicio)}</td>
      <td className="num whitespace-nowrap">{exibir(a.fim)}</td>
      <td><Selo tom={a.st.tom}>{a.st.texto}</Selo></td>
      <td className="whitespace-nowrap">{limite?<span className="inline-flex items-center gap-1" role="img" aria-label={a.historico.length+' de '+limite+' aulas'}>
        {Array.from({length:limite},(_,i)=><i key={i} aria-hidden="true" className={'size-2 rounded-full '+(i<a.historico.length?'bg-[#C9A227]':'bg-[#E7E1D2]')}/>)}
        <span className="num ml-1 text-xs text-[#3B4656]">{a.historico.length}/{limite}</span></span>
       :<span className="num text-xs text-[#3B4656]">{a.historico.length} {a.historico.length===1?'aula':'aulas'}</span>}</td>
      <td className="min-w-[15rem] align-top">
       <ContadorMentoria id={a.id} modalidade={a.modalidade} aulas={a.historico.length} anotacoesDisponiveis={anotacoesDisponiveis} inicio={a.inicio.toISOString().slice(0,10)} hoje={hojeIso}/>
       {a.modalidade==='MENTORIA'&&habilitaVendas&&(vendas===null?<p className="mt-2 text-xs text-[#5B6472]">Vínculo de venda indisponível nesta versão do banco.</p>:<VendaMentoria alunoId={a.id} hoje={hojeIso} vinculada={comVenda.has(a.id)}/>)}
       {a.historico.length>0&&<details className="mt-2 rounded-[10px] bg-[#F6F3EC] p-2">
        <summary className="cursor-pointer text-xs font-semibold text-[#0B1F3A]">Histórico de aulas</summary>
        <ol className="mt-2 divide-y divide-[#E7E1D2] text-xs">{a.historico.map(h=><li className="break-words py-1.5" key={h.numero}>
         <p className="font-semibold text-[#0B1F3A]">Aula <span className="num">{h.numero}</span> · <span className="num">{exibir(h.data)}</span></p><p><Nome>{h.tema}</Nome></p>
         {h.anotacoes&&<details className="mt-1 text-[#3B4656]"><summary className="cursor-pointer font-semibold">Anotação da aula</summary><p className="mt-1 whitespace-pre-wrap break-words"><Nome>{h.anotacoes}</Nome></p></details>}
        </li>)}</ol>
       </details>}
      </td>
     </tr>
    })}</tbody>
   </TabelaERP>}
  </Cartao>
 </div>
}
