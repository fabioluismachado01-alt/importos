import { parse } from 'csv-parse/browser/esm/sync'
export const CAMPOS_PEDIDOS_ARQUIVO=['canal','pedido','item','sku','quantidade','logistica','status','data'] as const
export const CANAIS_PEDIDOS_ARQUIVO=['MERCADO_LIVRE','SHOPEE','AMAZON','MAGALU','TIKTOK','CASAS_BAHIA'] as const
const statusAceitos=['PAGO','ENVIADO','ENTREGUE','PENDENTE','CANCELADO','DEVOLVIDO','ESTORNADO'] as const
const logisticas=['PROPRIO','FULL'] as const
const id=/^[A-Za-z0-9._:/-]{1,80}$/
export const LIMITE_CSV_PEDIDOS=100_000
export const LIMITE_ITENS_PEDIDOS=500
export const modeloCsvPedidos=CAMPOS_PEDIDOS_ARQUIVO.join(';')+'\nSHOPEE;000123;01;00045;2;PROPRIO;ENVIADO;2026-01-15\n'
export type ItemPedidoArquivo={item:string;sku:string;quantidade:number;linha:number}
export type PedidoArquivo={
 canal:typeof CANAIS_PEDIDOS_ARQUIVO[number];pedido:string;data:string;status:typeof statusAceitos[number];logistica:typeof logisticas[number];itens:ItemPedidoArquivo[]
}
function estaEm<T extends string>(v:string,conjunto:readonly T[]):v is T{return conjunto.some(x=>x===v)}
function dataIso(v:string){
 if(!/^20\d{2}-\d{2}-\d{2}$/.test(v))return false
 const d=new Date(v+'T00:00:00Z')
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v
}
export type CampoPedidoArquivo=typeof CAMPOS_PEDIDOS_ARQUIVO[number]
export type CanalPedidoArquivo=typeof CANAIS_PEDIDOS_ARQUIVO[number]
export type SeparadorPedidoArquivo=';'|','
export type MapeamentoPedidosArquivo={separador:SeparadorPedidoArquivo;colunas:Partial<Record<CampoPedidoArquivo,number>>;canalFixo?:CanalPedidoArquivo}
type LinhaArquivo={record:string[];info:{lines:number}}
function lerLinhasPedidos(csv:string,separador:SeparadorPedidoArquivo):LinhaArquivo[]{
 if(separador!==';'&&separador!==',')throw new RangeError('Selecione ponto e vírgula ou vírgula.')
 if(!csv.trim()||new TextEncoder().encode(csv).length>LIMITE_CSV_PEDIDOS)throw new RangeError('Use um CSV de até 100 KB.')
 let linhas:LinhaArquivo[]
 try{linhas=parse(csv,{delimiter:separador,bom:true,trim:true,skip_empty_lines:true,relax_column_count:false,max_record_size:4096,info:true}) as unknown as LinhaArquivo[]}
 catch{throw new RangeError('CSV inválido. Confira o separador e as aspas.')}
 if(!linhas.length)throw new RangeError('O cabeçalho está ausente.')
 if(linhas.length>LIMITE_ITENS_PEDIDOS+1)throw new RangeError('O arquivo precisa ter de 1 a 500 itens.')
 return linhas
}
function cabecalhosMapeaveis(cab:string[]){
 const nomes=cab.map(c=>c.trim().toLowerCase())
 if(cab.length>80||cab.some((v,i)=>!nomes[i]||v.length>120||/[\x00-\x1F\x7F]/.test(v))||new Set(nomes).size!==cab.length){
  throw new RangeError('Use até 80 cabeçalhos preenchidos e sem nomes repetidos.')
 }
 return cab
}
export function lerCabecalhosPedidos(csv:string,separador:SeparadorPedidoArquivo){
 return cabecalhosMapeaveis(lerLinhasPedidos(csv,separador)[0].record)
}
function validarMapa(cab:string[],mapa:MapeamentoPedidosArquivo){
 cabecalhosMapeaveis(cab)
 if(mapa.canalFixo!==undefined&&!estaEm(mapa.canalFixo,CANAIS_PEDIDOS_ARQUIVO))throw new RangeError('Selecione um marketplace válido.')
 const usados=new Set<number>()
 for(const campo of CAMPOS_PEDIDOS_ARQUIVO){
  const i=mapa.colunas[campo]
  if(campo==='canal'&&mapa.canalFixo){
   if(i!==undefined)throw new RangeError('Use o marketplace fixo ou a coluna Canal, não ambos.')
   continue
  }
  if(typeof i!=='number'||!Number.isInteger(i)||i<0||i>=cab.length)throw new RangeError('Selecione a coluna para “'+campo+'”.')
  if(usados.has(i))throw new RangeError('Use uma coluna diferente para cada campo.')
  usados.add(i)
 }
}
export function lerPedidosArquivo(csv:string,hoje:string,mapa?:MapeamentoPedidosArquivo){
 if(!dataIso(hoje))throw new RangeError('Data de referência inválida.')
 const linhas=lerLinhasPedidos(csv,mapa?.separador??';'),cab=linhas[0].record
 if(mapa)validarMapa(cab,mapa)
 else if(cab.length!==CAMPOS_PEDIDOS_ARQUIVO.length||cab.some((v,i)=>v.toLowerCase()!==CAMPOS_PEDIDOS_ARQUIVO[i]))throw new RangeError('O cabeçalho precisa corresponder ao modelo da Central.')
 if(linhas.length<2)throw new RangeError('O arquivo precisa ter de 1 a 500 itens.')
 const grupos=new Map<string,PedidoArquivo>(),vistos=new Set<string>()
 let quantidadeUnidades=0
 for(const {record,info} of linhas.slice(1)){
  const [canalBruto,pedido,item,sku,q,logisticaBruta,statusBruto,data]=mapa ? CAMPOS_PEDIDOS_ARQUIVO.map(c=>c==='canal'&&mapa.canalFixo ? mapa.canalFixo : record[mapa.colunas[c]!]) : record
  const canal=canalBruto.toUpperCase(),logistica=logisticaBruta.toUpperCase(),status=statusBruto.toUpperCase(),linha=info.lines
  if(record.some(c=>/[\x00-\x1F\x7F]/.test(c))||!estaEm(canal,CANAIS_PEDIDOS_ARQUIVO)||!id.test(pedido)||!id.test(item)||!sku.trim()||sku.length>100||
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
