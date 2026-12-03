import 'server-only'
import Link from 'next/link'
import { GraduationCap } from 'lucide-react'
import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { DIAS_ALERTA_MENTORIA,diasRestantesMentoria,hojeMentoria } from '@/lib/central/mentorias'
import { donoMentorias,mentoriasHabilitadas } from '@/lib/central/mentorias-server'
import { Nome } from '@/components/privacidade/Privacidade'

export async function RadarMentorias(){
 if(!mentoriasHabilitadas())return null
 const {workspaceId,user}=await getAuthContext()
 if(!await donoMentorias(prisma,workspaceId,user.id))return null
 const hoje=hojeMentoria(),janela=new Date(hoje)
 janela.setUTCDate(janela.getUTCDate()+DIAS_ALERTA_MENTORIA)
 const registros=await prisma.men_aluno.findMany({
  where:{workspace_id:workspaceId,inicio:{lte:hoje},fim:{gte:hoje,lte:janela},workspace:{ativo:true,membros:{some:{user_id:user.id,role:'OWNER'}}}},
  orderBy:[{fim:'asc'},{id:'asc'}],take:9,select:{id:true,nome:true,fim:true},
 }).catch(e=>{
  if(e&&typeof e==='object'&&'code' in e&&e.code==='P2021')return null
  throw e
 })
 if(!registros)return null
 return <section aria-label="Radar de Mentorias" className="space-y-3 rounded-[14px] border border-[#E7E1D2] bg-white p-4 sm:p-5">
  <div className="flex flex-wrap items-center justify-between gap-2">
   <h2 className="flex items-center gap-2 font-bold text-marinho"><GraduationCap size={21} aria-hidden/> Radar de Mentorias</h2>
   <Link className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-marinho" href="/mentorias">Ver Mentorias</Link>
  </div>
  {!registros.length?<p className="text-sm text-slate-700">Nenhum acesso termina nos próximos 7 dias.</p>:
   <ul className="grid gap-2 sm:grid-cols-2">{registros.slice(0,8).map(x=>{
    const d=diasRestantesMentoria(x.fim,hoje)
    return <li className={'min-w-0 rounded-xl p-3 '+(d===0?'bg-amber-50':'bg-[#F6F3EC]')} key={x.id}>
     <p className="break-words text-sm font-bold text-marinho"><Nome>{x.nome}</Nome></p>
     <p className="mt-1 text-xs text-slate-700">{d===0?'Último dia hoje: confira a remoção manual do grupo.':d===1?'Último dia amanhã.':'Último dia em '+d+' dias.'}</p>
    </li>
   })}</ul>}
  {registros.length>8&&<p className="text-xs text-slate-600">Mais vencimentos na lista de Mentorias.</p>}
 </section>
}
