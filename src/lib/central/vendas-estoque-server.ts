import 'server-only'

import { createHash } from 'node:crypto'
import type { Prisma } from '@prisma/client'
import { dateSql } from './contas'
import { gravarMovimentoEstoqueTx } from './estoque-server'
import { consumirNaData, type LoteSimulado, type PreviaVenda, type VendaEstoque } from './vendas-estoque'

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
  // Mesma ordem PEPS da gravação (estoque-server): data de entrada, criação, id.
  const lotes: LoteSimulado[] = (await tx.est_lote.findMany({
    where:{workspace_id,produto_id:{in:ids},saldo:{gt:0}},
    orderBy:[{data_entrada:'asc'},{created_at:'asc'},{id:'asc'}],
    select:{produto_id:true,data_entrada:true,saldo:true},
  })).map(l=>({produto_id:l.produto_id,data_entrada:l.data_entrada.toISOString().slice(0,10),saldo:l.saldo}))
  const registros = new Map(gravados.map(g=>[g.chave,g.assinatura]))
  const skus = new Map<string,string[]>()
  for (const p of catalogo) if(p.sku_interno) skus.set(p.sku_interno,[...(skus.get(p.sku_interno)??[]),p.id])
  return vendas.map<Planejada>(v=>{
    const resultado=(status:PreviaVenda['resultado'],detalhe:string,produtoId?:string)=>({linha:{...v,resultado:status,detalhe},produtoId})
    const anterior=registros.get(chave(v))
    if(anterior) {
      if(v.apta && anterior===assinatura(v))return resultado('JÁ REGISTRADA','Nenhuma nova baixa.')
      return resultado('BLOQUEADA','O item mudou após a baixa. Confira o histórico e faça o ajuste manual, se necessário.')
    }
    if(v.logistica==='FULL')return resultado('FULL','Ignorada: não afeta o estoque próprio.')
    if(!v.apta)return resultado('STATUS','Ignorada pelo status informado.')
    const candidatos=skus.get(v.sku)??[]
    if(candidatos.length>1)return resultado('BLOQUEADA','SKU duplicado no catálogo.')
    if(candidatos.length===0)return {linha:{...v,resultado:'BLOQUEADA',detalhe:'SKU ativo não encontrado.',skuBloqueio:'AUSENTE'}}
    const id=candidatos[0]
    if(!consumirNaData(lotes,id,v.data,v.quantidade)){
      return resultado('BLOQUEADA','Sem saldo deste SKU na data da venda ('+v.data.split('-').reverse().join('/')+'), considerando as linhas anteriores. Lance o saldo inicial ou a entrada com data até a venda.')
    }
    return resultado('APTA','Baixa pelo lote mais antigo disponível na data da venda.',id)
  })
}

export async function gravarPlanoVendas(tx: Prisma.TransactionClient, workspaceId: string, userId: string, plano: Planejada[]) {
  // Linhas bloqueadas não travam as demais: grava as aptas e devolve as bloqueadas.
  const baixas=plano.filter(x=>x.linha.resultado==='APTA')
  for(const {linha:v,produtoId} of baixas){
    if(!produtoId)throw new RangeError('Produto não encontrado.')
    // Data do movimento = data da venda (não a data da importação).
    await gravarMovimentoEstoqueTx(tx,{workspaceId,produtoId,userId,data:dateSql(v.data)},{
      chave:chave(v),tipo:'SAIDA',quantidade:v.quantidade,custoUn:null,observacao:referencia(v),
    },assinatura(v))
  }
  return {gravadas:baixas.length,bloqueadas:plano.filter(x=>x.linha.resultado==='BLOQUEADA').map(x=>x.linha)}
}
