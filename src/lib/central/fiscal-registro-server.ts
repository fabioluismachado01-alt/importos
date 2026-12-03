import 'server-only'

import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { podeRegistrarFiscal, type ContextoRegistroFiscal } from './fiscal-registro'

export const registroFiscalHabilitado=()=>process.env.CENTRAL_FISCAL_REGISTRO==='1'
export const LIMITE_CATALOGO_FISCAL=5000
export const selectProdutoFiscal={id:true,sku_interno:true,nome:true} as const

export async function membroFiscal(db:Prisma.TransactionClient, workspaceId:string, userId:string) {
  const membro=await db.workspace_membro.findUnique({
    where:{workspace_id_user_id:{workspace_id:workspaceId,user_id:userId}},
    select:{role:true,workspace:{select:{ativo:true}}},
  })
  return !!membro?.workspace.ativo&&podeRegistrarFiscal(membro.role)
}

// Trate apenas a ausência da tabela de histórico, no ponto onde ela é consultada.
function tabelaRegistroAusente(erro:unknown) {
  if (!erro || typeof erro!=='object' || !('code' in erro) || erro.code!=='P2021') return false
  const meta='meta' in erro ? erro.meta : null
  if (!meta || typeof meta!=='object') return false
  const tabela='table' in meta ? meta.table : null
  if (typeof tabela==='string' && tabela!=='(not available)') {
    return tabela.replaceAll('"','').split('.').at(-1)==='fis_entrada_registro'
  }
  return 'modelName' in meta && meta.modelName==='fis_entrada_registro'
}

export async function carregarRegistroFiscal(workspaceId:string,userId:string):Promise<ContextoRegistroFiscal|null> {
  if(!registroFiscalHabilitado()||!await membroFiscal(prisma,workspaceId,userId))return null
  const [empresa,produtos,registros]=await Promise.all([
    prisma.empresa.findUnique({where:{workspace_id:workspaceId},select:{cnpj:true,razao_social:true}}),
    prisma.produto_catalogo.findMany({where:{workspace_id:workspaceId,ativo:true,sku_interno:{not:null}},
      select:selectProdutoFiscal,orderBy:[{sku_interno:'asc'},{id:'asc'}],take:LIMITE_CATALOGO_FISCAL}),
    prisma.fis_entrada_registro.findMany({where:{workspace_id:workspaceId},orderBy:[{created_at:'desc'},{id:'desc'}],take:15,
      select:{id:true,chave:true,numero:true,serie:true,ambiente:true,emissao:true,emitente:true,created_at:true,
        quantidade_itens:true,total_centavos:true}}).catch((erro:unknown)=>{
          if(tabelaRegistroAusente(erro))return null
          throw erro
        }),
  ])
  if(registros===null)return null
  return {
    empresa:empresa?{nome:empresa.razao_social,cnpj:empresa.cnpj}:null,produtos,
    registros:registros.map(r=>({
      id:r.id,chave:r.chave,numero:r.numero,serie:r.serie,ambiente:r.ambiente,emitente:r.emitente,
      emissao:r.emissao.toISOString().slice(0,10),criadoEm:r.created_at.toISOString(),quantidadeItens:r.quantidade_itens,
      totalCentavos:Number(r.total_centavos),
    })),
  }
}
