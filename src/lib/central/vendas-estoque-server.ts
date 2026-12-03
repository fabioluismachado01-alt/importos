import 'server-only'

import { createHash } from 'node:crypto'
import type { Prisma } from '@prisma/client'
import { dateSql } from './contas'
import { gravarMovimentoEstoqueTx } from './estoque-server'
import type { PreviaVenda, VendaEstoque } from './vendas-estoque'

const hash = (valores: unknown[]) => createHash('sha256').update(JSON.stringify(valores)).digest('hex')
const chave = (v: VendaEstoque) => 'venda:' + hash([v.canal, v.pedido, v.item])
const assinatura = (v: VendaEstoque) => hash([v.sku, v.quantidade, v.logistica, v.data])
const referencia = (v: VendaEstoque) => [v.canal, v.pedido, v.item, v.data].join(' · ')

type Planejada = { linha: PreviaVenda; produtoId?: string }

export async function planejarVendas(tx: Prisma.TransactionClient, workspace_id: string, vendas: VendaEstoque[]): Promise<Planejada[]> {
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

export async function gravarPlanoVendas(tx: Prisma.TransactionClient, workspaceId: string, userId: string, hoje: string, plano: Planejada[]) {
  if(plano.some(x=>x.linha.resultado==='BLOQUEADA'))throw new RangeError('O estoque ou o relatório mudou. Gere nova prévia. Nada foi gravado.')
  const baixas=plano.filter(x=>x.linha.resultado==='APTA')
  for(const {linha:v,produtoId} of baixas){
    if(!produtoId)throw new RangeError('Produto não encontrado.')
    await gravarMovimentoEstoqueTx(tx,{workspaceId,produtoId,userId,data:dateSql(hoje)},{
      chave:chave(v),tipo:'SAIDA',quantidade:v.quantidade,custoUn:null,observacao:referencia(v),
    },assinatura(v))
  }
  return baixas.length
}
