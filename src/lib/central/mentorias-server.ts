import 'server-only'
import type { Prisma } from '@prisma/client'
export const mentoriasHabilitadas=()=>process.env.CENTRAL_MENTORIAS==='1'
export async function donoMentorias(db:Prisma.TransactionClient,workspaceId:string,userId:string){
 return Boolean(await db.workspace_membro.findFirst({
  where:{workspace_id:workspaceId,user_id:userId,role:'OWNER',workspace:{ativo:true}},select:{id:true},
 }))
}
export const colunaAnotacoesMentoriaAusente=(erro:unknown)=>Boolean(erro&&typeof erro==='object'&&'code' in erro&&erro.code==='P2022')
export const recebiveisMentoriaHabilitados=()=>mentoriasHabilitadas()&&process.env.CENTRAL_MENTORIAS_RECEBIVEIS==='1'
export const tabelaVendaMentoriaAusente=(erro:unknown)=>Boolean(erro&&typeof erro==='object'&&'code' in erro&&erro.code==='P2021')
