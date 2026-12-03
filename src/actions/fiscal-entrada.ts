'use server'

import { createHash } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { revalidarCentral } from '@/lib/revalidar-central'
import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { decodificarXmlNfe, lerPreviaNfe, LIMITE_REGISTRO_NFE, LIMITE_VINCULOS_NFE } from '@/lib/central/nfe-entrada'
import { conferirRegistroFiscal, lerVinculosFiscais, vincularSkusFiscais, type VinculoFiscal } from '@/lib/central/fiscal-registro'
import { LIMITE_CATALOGO_FISCAL, membroFiscal, registroFiscalHabilitado, selectProdutoFiscal } from '@/lib/central/fiscal-registro-server'
import { emCaixaSerial } from '@/lib/central/saldo-caixa-server'

export async function registrarEntradaFiscal(form:FormData):Promise<{ok:boolean;mensagem:string}> {
  const {workspaceId,user}=await getAuthContext()
  if(!registroFiscalHabilitado()||!await membroFiscal(prisma,workspaceId,user.id)){
    return {ok:false,mensagem:'O registro fiscal não está disponível para este acesso.'}
  }
  try {
    if(!(form instanceof FormData))throw new RangeError('Envie o XML e os vínculos da nota.')
    const arquivo=form.get('xml')
    const json=form.get('vinculos')
    if(!(arquivo instanceof File)||!arquivo.size||arquivo.size>LIMITE_REGISTRO_NFE
      ||typeof json!=='string'||Buffer.byteLength(json,'utf8')>LIMITE_VINCULOS_NFE){
      throw new RangeError('Envie um XML de até 700 KB e os SKUs dos itens.')
    }
    const bytes=await arquivo.arrayBuffer()
    const nota=lerPreviaNfe(decodificarXmlNfe(bytes))
    const hash=createHash('sha256').update(Buffer.from(bytes)).digest('hex')
    const existe=await emCaixaSerial(async tx=>{
      if(!await membroFiscal(tx,workspaceId,user.id))throw new RangeError('Seu acesso não permite registrar esta nota.')
      const empresa=await tx.empresa.findUnique({where:{workspace_id:workspaceId},select:{id:true,cnpj:true}})
      conferirRegistroFiscal(nota,empresa?.cnpj)
      const criterio={workspace_id:workspaceId,ambiente:nota.ambiente,chave:nota.chave}
      const anterior=await tx.fis_entrada_registro.findUnique({
        where:{workspace_id_ambiente_chave:criterio},select:{xml_sha256:true},
      })
      if(anterior){
        if(anterior.xml_sha256!==hash)throw new RangeError('Já existe um registro com esta chave e um arquivo diferente. Nada foi sobrescrito.')
        return true
      }
      const vinculos=lerVinculosFiscais(json,nota.itens)
      // Não limitar pelo texto recebido: detectar também SKUs equivalentes por caixa/espaços e duplicados.
      const produtos=await tx.produto_catalogo.findMany({where:{workspace_id:workspaceId,ativo:true,sku_interno:{not:null}},
        select:selectProdutoFiscal,take:LIMITE_CATALOGO_FISCAL+1})
      if(produtos.length>LIMITE_CATALOGO_FISCAL)throw new RangeError('O catálogo excede o limite desta prévia de registro.')
      const mapeamento=vincularSkusFiscais(vinculos,produtos)
      await tx.fis_entrada_registro.create({data:{
        ...criterio,xml_sha256:hash,numero:nota.numero,serie:nota.serie,emissao:new Date(nota.emissao+'T00:00:00Z'),
        emitente:nota.emitente,quantidade_itens:nota.itens.length,total_centavos:BigInt(nota.totais.nota),
        snapshot:{nota,mapeamento,empresaId:empresa!.id},registrado_por:user.id,
      }})
      return false
    })
    revalidatePath('/fiscal/entrada')
    revalidarCentral()
    return {ok:true,mensagem:existe?'Este XML já está registrado. Os vínculos anteriores foram mantidos.':'Conferência registrada. Nenhum lançamento foi feito.'}
  }catch(e){
    if(e instanceof RangeError)return {ok:false,mensagem:e.message}
    if(typeof e==='object'&&e!==null&&'code' in e&&e.code==='P2002'){
      return {ok:false,mensagem:'Outra conferência registrou esta chave agora. Atualize o histórico e confira antes de tentar novamente.'}
    }
    return {ok:false,mensagem:'Não foi possível registrar a nota. Confira o histórico antes de tentar novamente.'}
  }
}

export async function lerVinculosEntradaFiscal(id:string):Promise<VinculoFiscal[]|null> {
  const {workspaceId,user}=await getAuthContext()
  if(!registroFiscalHabilitado()||typeof id!=='string'||id.length>60||!await membroFiscal(prisma,workspaceId,user.id))return null
  const r=await prisma.fis_entrada_registro.findFirst({
    where:{id,workspace_id:workspaceId,versao_snapshot:1},
    select:{snapshot:true},
  })
  const s=r?.snapshot
  if(!s||typeof s!=='object'||Array.isArray(s)||!Array.isArray(s.mapeamento))return null
  return s.mapeamento.flatMap(m=>{
    if(!m||typeof m!=='object'||Array.isArray(m)||typeof m.numero!=='number'||typeof m.produtoId!=='string'
      ||typeof m.sku!=='string'||typeof m.nome!=='string')return []
    return [{numero:m.numero,produtoId:m.produtoId,sku:m.sku,nome:m.nome}]
  })
}
