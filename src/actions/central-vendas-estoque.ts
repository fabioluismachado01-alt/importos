'use server'

import { createHash } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import type { Prisma } from '@prisma/client'
import { getAuthContext } from '@/lib/auth'
import { alertaTabelaFinanceira, dateSql, hojeBrasilia } from '@/lib/central/contas'
import { gravarMovimentoEstoqueTx } from '@/lib/central/estoque-server'
import { emCaixaSerial } from '@/lib/central/saldo-caixa-server'
import { lerVendasEstoque, type PreviaVenda, type ResultadoVendasEstoque, type VendaEstoque } from '@/lib/central/vendas-estoque'

const hash = (valores: unknown[]) => createHash('sha256').update(JSON.stringify(valores)).digest('hex')
const chave = (v: VendaEstoque) => 'venda:' + hash([v.canal, v.pedido, v.item])
const assinatura = (v: VendaEstoque) => hash([v.sku, v.quantidade, v.logistica, v.data])
const referencia = (v: VendaEstoque) => [v.canal, v.pedido, v.item, v.data].join(' · ')

type Planejada = { linha: PreviaVenda; produtoId?: string }

async function planejar(tx: Prisma.TransactionClient, workspace_id: string, vendas: VendaEstoque[]): Promise<Planejada[]> {
  const aptas = vendas.filter(v=>v.apta)
  const [catalogo, gravados] = await Promise.all([
    tx.produto_catalogo.findMany({
      where:{workspace_id, ativo:true, sku_interno:{in:[...new Set(aptas.map(v=>v.sku))]}},
      select:{id:true,sku_interno:true},
    }),
    tx.est_movimento.findMany({where:{workspace_id,chave:{in:vendas.map(chave)}},select:{chave:true,assinatura:true}}),
  ])
  const ids = catalogo.map(p=>p.id)
  const [saldos,cortes] = await Promise.all([
    tx.est_lote.groupBy({by:['produto_id'],orderBy:{produto_id:'asc'},where:{workspace_id,produto_id:{in:ids},saldo:{gt:0}},_sum:{saldo:true}}),
    tx.est_lote.groupBy({by:['produto_id'],orderBy:{produto_id:'asc'},where:{workspace_id,produto_id:{in:ids}},_min:{data_entrada:true}}),
  ])
  const sal = new Map(saldos.map(s=>[s.produto_id,s._sum?.saldo??0]))
  const corte = new Map(cortes.map(c=>[c.produto_id,c._min?.data_entrada?.toISOString().slice(0,10)]))
  const registros = new Map(gravados.map(g=>[g.chave,g.assinatura]))
  const skus = new Map<string,string[]>()
  for (const p of catalogo) if(p.sku_interno) skus.set(p.sku_interno,[...(skus.get(p.sku_interno)??[]),p.id])
  return vendas.map(v=>{
    const resultado=(status:PreviaVenda['resultado'],detalhe:string,produtoId?:string)=>({linha:{...v,resultado:status,detalhe},produtoId})
    const anterior=registros.get(chave(v))
    if(anterior) {
      if(v.apta && anterior===assinatura(v))return resultado('JÁ REGISTRADA','Nenhuma nova baixa.')
      return resultado('BLOQUEADA','O item mudou após a baixa. Confira o histórico e faça o ajuste manual, se necessário.')
    }
    if(v.logistica==='FULL')return resultado('FULL','Ignorada: não afeta o estoque próprio.')
    if(!v.apta)return resultado('STATUS','Ignorada pelo status informado.')
    const candidatos=skus.get(v.sku)??[]
    if(candidatos.length!==1)return resultado('BLOQUEADA',candidatos.length?'SKU duplicado no catálogo.':'SKU ativo não encontrado.')
    const id=candidatos[0], abertura=corte.get(id)
    if(!abertura||v.data<abertura)return resultado('BLOQUEADA','A venda é anterior à primeira entrada deste SKU ou não há abertura.')
    const atual=sal.get(id)??0
    if(atual<v.quantidade)return resultado('BLOQUEADA','Saldo insuficiente após considerar as linhas anteriores.')
    sal.set(id,atual-v.quantidade)
    return resultado('APTA','Baixa pelo lote mais antigo na confirmação.',id)
  })
}

function falha(e: unknown): ResultadoVendasEstoque {
  if(e instanceof RangeError)return {ok:false,mensagem:e.message}
  if(alertaTabelaFinanceira(e))return {ok:false,mensagem:'O estoque ainda não está habilitado neste ambiente.'}
  return {ok:false,mensagem:'Não foi possível validar ou gravar. Confira o histórico antes de repetir.'}
}

export async function preverVendasEstoque(_: ResultadoVendasEstoque,form:FormData):Promise<ResultadoVendasEstoque> {
  const {workspaceId}=await getAuthContext()
  try {
    const csv=form.get('csv')
    if(typeof csv!=='string')throw new RangeError('Informe um CSV.')
    const vendas=lerVendasEstoque(csv,hojeBrasilia())
    const linhas=(await emCaixaSerial(tx=>planejar(tx,workspaceId,vendas))).map(x=>x.linha)
    const confirmavel=linhas.some(v=>v.resultado==='APTA')&&!linhas.some(v=>v.resultado==='BLOQUEADA')
    return {ok:true,linhas,csv:csv.replace(/\r\n?/g,'\n'),confirmavel,mensagem:confirmavel?'Prévia pronta. Nada foi gravado.':'Nenhuma baixa pode ser confirmada com esta prévia.'}
  } catch(e){return falha(e)}
}

export async function confirmarVendasEstoque(_:ResultadoVendasEstoque,form:FormData):Promise<ResultadoVendasEstoque> {
  const {workspaceId,user}=await getAuthContext()
  try {
    const csv=form.get('csv')
    if(typeof csv!=='string')throw new RangeError('Informe um CSV.')
    const hoje=hojeBrasilia()
    const vendas=lerVendasEstoque(csv,hoje)
    const quantidade=await emCaixaSerial(async tx=>{
      const plano=await planejar(tx,workspaceId,vendas)
      if(plano.some(x=>x.linha.resultado==='BLOQUEADA'))throw new RangeError('O estoque ou o relatório mudou. Gere nova prévia. Nada foi gravado.')
      const baixas=plano.filter(x=>x.linha.resultado==='APTA')
      for(const {linha:v,produtoId} of baixas){
        if(!produtoId)throw new RangeError('Produto não encontrado.')
        await gravarMovimentoEstoqueTx(tx,{workspaceId,produtoId,userId:user.id,data:dateSql(hoje)},{
          chave:chave(v),tipo:'SAIDA',quantidade:v.quantidade,custoUn:null,observacao:referencia(v),
        },assinatura(v))
      }
      return baixas.length
    })
    revalidatePath('/estoque/movimentacoes')
    return {ok:true,mensagem:quantidade===0?'Nenhuma nova baixa: os itens já foram registrados ou ignorados.':quantidade+' item(ns) baixado(s) no estoque próprio.'}
  } catch(e){return falha(e)}
}
