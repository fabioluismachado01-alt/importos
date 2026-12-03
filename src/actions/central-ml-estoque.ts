'use server'

import { createHash } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { revalidarCentral } from '@/lib/revalidar-central'
import type { Prisma } from '@prisma/client'
import { getAuthContext } from '@/lib/auth'
import { alertaTabelaFinanceira, hojeBrasilia } from '@/lib/central/contas'
import { classificarPedidoMl, dataPedidoMl, periodoMlEstoque, type ResultadoMlEstoque } from '@/lib/central/ml-estoque'
import { mensagemBaixasGravadas, resumoPlanoVendas } from '@/lib/central/vendas-estoque'
import { gravarPlanoVendas, planejarVendas } from '@/lib/central/vendas-estoque-server'
import { emCaixaSerial } from '@/lib/central/saldo-caixa-server'

function periodo(f:FormData, hoje:string){
  const de=f.get('de'),ate=f.get('ate')
  if(typeof de!=='string'||typeof ate!=='string')throw new RangeError('Informe o período.')
  return periodoMlEstoque(de,ate,hoje)
}
async function preparar(tx:Prisma.TransactionClient,workspace_id:string,p:ReturnType<typeof periodo>){
  const achados=await tx.ml_pedido.findMany({
    where:{workspace_id,conexao:{workspace_id},data_compra:{gte:p.primeiroUtc,lt:p.limiteUtc}},
    orderBy:[{data_compra:'asc'},{id:'asc'}],take:601,
    select:{ml_order_id:true,ml_item_id:true,sku:true,quantidade:true,data_compra:true,status:true,logistica_tipo:true,devolucao_status:true,claim_id:true,ml_tags:true},
  })
  if(achados.length>600)throw new RangeError('Muitos pedidos neste período. Consulte menos dias.')
  const pedidos=achados.filter(o=>{const d=dataPedidoMl(o.data_compra);return d>=p.de&&d<=p.ate})
  if(pedidos.length>300)throw new RangeError('Há mais de 300 itens neste período. Consulte menos dias.')
  const classificadas=pedidos.map(classificarPedidoMl)
  const plano=await planejarVendas(tx,workspace_id,classificadas.flatMap(c=>c.venda?[c.venda]:[]))
  const linhas=[...plano.map(c=>c.linha),...classificadas.flatMap(c=>c.ignorada?[c.ignorada]:[])]
  if(plano.filter(x=>x.linha.resultado==='APTA').length>40)throw new RangeError('Há mais de 40 itens aptos. Escolha um período menor para revisar e confirmar.')
  const assinatura=createHash('sha256').update(JSON.stringify({p:[p.de,p.ate],linhas,alvos:plano.map(x=>x.produtoId??null)})).digest('hex')
  return {plano,linhas,assinatura,confirmavel:resumoPlanoVendas(plano.map(x=>x.linha)).confirmavel}
}
function falha(e:unknown):ResultadoMlEstoque{
  if(e instanceof RangeError)return {ok:false,mensagem:e.message}
  if(alertaTabelaFinanceira(e))return {ok:false,mensagem:'O estoque ainda não está habilitado para esta função.'}
  return {ok:false,mensagem:'Não foi possível concluir. Confira o histórico antes de repetir.'}
}
export async function preverEstoqueMl(_:ResultadoMlEstoque,form:FormData):Promise<ResultadoMlEstoque>{
  const {workspaceId}=await getAuthContext()
  try{
    const p=periodo(form,hojeBrasilia())
    const {linhas,assinatura,confirmavel}=await emCaixaSerial(tx=>preparar(tx,workspaceId,p))
    return {ok:true,linhas,assinatura,confirmavel,de:p.de,ate:p.ate,mensagem:linhas.length?'Prévia gerada. Nada foi baixado.':'Nenhum item sincronizado nesse período.'}
  }catch(e){return falha(e)}
}
export async function confirmarEstoqueMl(_:ResultadoMlEstoque,form:FormData):Promise<ResultadoMlEstoque>{
  const {workspaceId,user}=await getAuthContext()
  try{
    const hoje=hojeBrasilia(), p=periodo(form,hoje)
    const assinatura=form.get('assinatura')
    if(typeof assinatura!=='string'||!/^[a-f0-9]{64}$/.test(assinatura))throw new RangeError('Gere a prévia antes de confirmar.')
    const r=await emCaixaSerial(async tx=>{
      const novo=await preparar(tx,workspaceId,p)
      if(!novo.confirmavel||assinatura!==novo.assinatura)throw new RangeError('Os pedidos ou saldos mudaram. Gere outra prévia. Nada foi gravado.')
      return gravarPlanoVendas(tx,workspaceId,user.id,novo.plano)
    })
    revalidatePath('/estoque/movimentacoes')
    revalidarCentral()
    return {ok:true,mensagem:mensagemBaixasGravadas(r.gravadas,r.bloqueadas.length),linhas:r.bloqueadas}
  }catch(e){return falha(e)}
}
