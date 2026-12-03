import type { PreviaVenda, VendaEstoque } from './vendas-estoque'

export type ItemMlEstoque = {
  ml_order_id: string; ml_item_id: string; sku: string | null; quantidade: number; data_compra: Date;
  status: string; logistica_tipo: string | null; devolucao_status: string | null; claim_id: string | null; ml_tags: string | null;
}

const dataSP = new Intl.DateTimeFormat('sv-SE', {timeZone:'America/Sao_Paulo',dateStyle:'short'})
const propria = new Set(['drop_off','xd_drop_off','cross_docking','self_service'])
const ocorrencias = new Set(['refunded','partially_refunded','returned','cancelled','canceled','invalid','mediation','dispute'])
const id = /^[A-Za-z0-9._:/-]{1,80}$/

export function dataPedidoMl(data: Date) { return dataSP.format(data) }

export function classificarPedidoMl(p: ItemMlEstoque): { venda?: VendaEstoque; ignorada?: PreviaVenda } {
  const logistica = p.logistica_tipo?.trim().toLowerCase()
  const tags = new Set((p.ml_tags??'').toLowerCase().split(',').map(t=>t.trim()))
  const venda: VendaEstoque = {
    canal:'MERCADO_LIVRE',pedido:p.ml_order_id,item:p.ml_item_id,sku:p.sku?.trim()??'',
    quantidade:p.quantidade,data:dataPedidoMl(p.data_compra),logistica:logistica==='fulfillment'?'FULL':'PROPRIO',status:'PAGO',apta:true,
  }
  const ignorar = (resultado: PreviaVenda['resultado'],detalhe:string) => ({ignorada:{...venda,apta:false,resultado,detalhe}})
  if(logistica==='fulfillment')return ignorar('FULL','Não altera o estoque próprio.')
  if(!logistica||!propria.has(logistica))return ignorar('STATUS','Logística própria não confirmada. Não será baixado.')
  if(p.status.toLowerCase()!=='paid'||!tags.has('paid')||p.claim_id||p.devolucao_status||[...tags].some(t=>ocorrencias.has(t))){
    return ignorar('STATUS','Pagamento não confirmado ou pedido com ocorrência. Ficou fora da baixa.')
  }
  if(!id.test(venda.pedido)||!id.test(venda.item)||!venda.sku||venda.sku.length>100||!Number.isInteger(venda.quantidade)||venda.quantidade<1||venda.quantidade>999999){
    return ignorar('STATUS','SKU, item, pedido ou quantidade não está confiável. Ficou fora da baixa.')
  }
  return {venda}
}

export function periodoMlEstoque(de: string, ate: string, hoje: string) {
  const ler = (x:string) => {
    if(!/^20\d\d-\d\d-\d\d$/.test(x))throw new RangeError('Informe datas válidas.')
    const v=new Date(x+'T00:00:00.000Z')
    if(!Number.isFinite(v.getTime())||v.toISOString().slice(0,10)!==x)throw new RangeError('Informe datas válidas.')
    return v.getTime()
  }
  const dia=86400000, inicio=ler(de), fim=ler(ate)
  if(inicio>fim||ate>hoje||fim-inicio>=14*dia)throw new RangeError('Escolha até 14 dias, sem datas futuras.')
  return {de,ate,primeiroUtc:new Date(inicio),limiteUtc:new Date(fim+2*dia)}
}

export type ResultadoMlEstoque = {
  ok:boolean; mensagem:string; linhas?:PreviaVenda[]; de?:string; ate?:string; assinatura?:string; confirmavel?:boolean
}
