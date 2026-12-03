import { parse } from 'csv-parse/browser/esm/sync'
const cabecalho=['canal','pedido','item','sku','quantidade','logistica','status','data'] as const
const canais=['MERCADO_LIVRE','SHOPEE','AMAZON','MAGALU','TIKTOK','CASAS_BAHIA'] as const
const statusAceitos=['PAGO','ENVIADO','ENTREGUE','PENDENTE','CANCELADO','DEVOLVIDO','ESTORNADO'] as const
const logisticas=['PROPRIO','FULL'] as const
const id=/^[A-Za-z0-9._:/-]{1,80}$/
export const LIMITE_CSV_PEDIDOS=100_000
export const LIMITE_ITENS_PEDIDOS=500
export const modeloCsvPedidos=cabecalho.join(';')+'\nSHOPEE;000123;01;00045;2;PROPRIO;ENVIADO;2026-01-15\n'
export type ItemPedidoArquivo={item:string;sku:string;quantidade:number;linha:number}
export type PedidoArquivo={
 canal:typeof canais[number];pedido:string;data:string;status:typeof statusAceitos[number];logistica:typeof logisticas[number];itens:ItemPedidoArquivo[]
}
function estaEm<T extends string>(v:string,conjunto:readonly T[]):v is T{return conjunto.some(x=>x===v)}
function dataIso(v:string){
 if(!/^20\d{2}-\d{2}-\d{2}$/.test(v))return false
 const d=new Date(v+'T00:00:00Z')
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v
}
export function lerPedidosArquivo(csv:string,hoje:string){
 if(!dataIso(hoje))throw new RangeError('Data de referência inválida.')
 if(!csv.trim()||new TextEncoder().encode(csv).length>LIMITE_CSV_PEDIDOS)throw new RangeError('Use um CSV de até 100 KB.')
 let linhas:Array<{record:string[];info:{lines:number}}>
 // A declaração de tipos da biblioteca não especializa a saída com info: true.
 try{linhas=parse(csv,{delimiter:';',bom:true,trim:true,skip_empty_lines:true,relax_column_count:false,max_record_size:1400,info:true}) as unknown as typeof linhas}
 catch{throw new RangeError('CSV inválido. Use o modelo com ponto e vírgula e aspas fechadas.')}
 if(!linhas.length||linhas[0].record.length!==cabecalho.length||linhas[0].record.some((v,i)=>v.toLowerCase()!==cabecalho[i]))throw new RangeError('O cabeçalho precisa corresponder ao modelo da Central.')
 if(linhas.length<2||linhas.length>LIMITE_ITENS_PEDIDOS+1)throw new RangeError('O arquivo precisa ter de 1 a 500 itens.')
 const grupos=new Map<string,PedidoArquivo>(),vistos=new Set<string>()
 let quantidadeUnidades=0
 for(const {record,info} of linhas.slice(1)){
  const [canalBruto,pedido,item,sku,q,logisticaBruta,statusBruto,data]=record
  const canal=canalBruto.toUpperCase(),logistica=logisticaBruta.toUpperCase(),status=statusBruto.toUpperCase(),linha=info.lines
  if(record.some(c=>/[\x00-\x1F\x7F]/.test(c))||!estaEm(canal,canais)||!id.test(pedido)||!id.test(item)||!sku.trim()||sku.length>100||
     !/^[1-9]\d{0,5}$/.test(q)||!estaEm(status,statusAceitos)||!estaEm(logistica,logisticas)||!dataIso(data)||data>hoje)throw new RangeError('Confira os campos da linha '+linha+'.')
  const chaveLinha=JSON.stringify([canal,pedido,item])
  if(vistos.has(chaveLinha))throw new RangeError('Pedido e item repetidos na linha '+linha+'.')
  const chavePedido=JSON.stringify([canal,pedido]),existente=grupos.get(chavePedido)
  if(existente&&(existente.data!==data||existente.status!==status||existente.logistica!==logistica))throw new RangeError('Data, status ou logística conflitante dentro do pedido na linha '+linha+'.')
  const grupo:PedidoArquivo=existente??{canal,pedido,data,status,logistica,itens:[]},quantidade=Number(q)
  grupo.itens.push({item,sku,quantidade,linha});grupos.set(chavePedido,grupo);vistos.add(chaveLinha);quantidadeUnidades+=quantidade
 }
 return {pedidos:[...grupos.values()],quantidadeItens:vistos.size,quantidadeUnidades}
}
