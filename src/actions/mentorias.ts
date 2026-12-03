'use server'
import { revalidatePath } from 'next/cache'
import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { lerCadastroMentoria,LIMITE_AULAS_MENTORIA } from '@/lib/central/mentorias'
import { donoMentorias,mentoriasHabilitadas } from '@/lib/central/mentorias-server'
import { emCaixaSerial } from '@/lib/central/saldo-caixa-server'
type Estado={ok:boolean;mensagem:string}
const bloqueado={ok:false,mensagem:'Mentorias indisponível para este acesso.'}
export async function cadastrarMentoria(_estado:Estado,form:FormData):Promise<Estado>{
 const {workspaceId,user}=await getAuthContext()
 if(!mentoriasHabilitadas())return bloqueado
 const dados=form instanceof FormData?lerCadastroMentoria(form):null
 if(!dados)return {ok:false,mensagem:'Confira nome, modalidade e data de início.'}
 try{
  const ok=await emCaixaSerial(async tx=>{
   if(!await donoMentorias(tx,workspaceId,user.id))return false
   await tx.men_aluno.create({data:{...dados,workspace_id:workspaceId}})
   return true
  })
  if(!ok)return bloqueado
  revalidatePath('/mentorias')
  return {ok:true,mensagem:'Aluno cadastrado.'}
 }catch{return {ok:false,mensagem:'Não foi possível confirmar o cadastro. Confira a lista antes de tentar novamente.'}}
}
export async function registrarAulaMentoria(_estado:Estado,form:FormData):Promise<Estado>{
 const {workspaceId,user}=await getAuthContext()
 if(!mentoriasHabilitadas()||!await donoMentorias(prisma,workspaceId,user.id))return bloqueado
 if(!(form instanceof FormData))return {ok:false,mensagem:'Dados da aula inválidos.'}
 const id=form.get('id'),total=form.get('aulas')
 if(typeof id!=='string'||!id||id.length>64||typeof total!=='string'||!/^\d$/.test(total)||Number(total)>=LIMITE_AULAS_MENTORIA)return {ok:false,mensagem:'Dados da aula inválidos.'}
 try{
  const r=await prisma.men_aluno.updateMany({
   where:{id,workspace_id:workspaceId,modalidade:'MENTORIA',aulas:Number(total),workspace:{ativo:true,membros:{some:{user_id:user.id,role:'OWNER'}}}},
   data:{aulas:{increment:1}},
  })
  revalidatePath('/mentorias')
  return r.count===1?{ok:true,mensagem:'Aula registrada.'}:{ok:false,mensagem:'Confira se o contador mudou antes de registrar outra aula.'}
 }catch{return {ok:false,mensagem:'Não foi possível confirmar a aula. Confira o contador antes de tentar novamente.'}}
}
