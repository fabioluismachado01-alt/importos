import { parse } from 'csv-parse/browser/esm/sync'

export const LIMITE_CSV_INVENTARIO = 100_000
export const INVENTARIO_SALDO_EXEMPLO = 'local;sku;quantidade\nPRÓPRIO;00045;12\nFULL;00045;20\nPRÓPRIO;00091;3\n'
export const INVENTARIO_CONTAGEM_EXEMPLO = 'local;sku;quantidade\nPRÓPRIO;00045;10\nFULL;00045;20\nPRÓPRIO;00777;0\n'
export type LinhaInventario = { local:string; sku:string; quantidade:number }
export type StatusInventario = 'CONFERE'|'FALTA'|'SOBRA'|'SO_SALDO'|'SO_CONTAGEM'
export type ComparacaoInventario = { local:string; sku:string; esperado:number|null; contado:number|null; diferenca:number|null; status:StatusInventario }

const id = (linha:Pick<LinhaInventario,'local'|'sku'>) => JSON.stringify([linha.local,linha.sku])
const valido = (v:string,limite:number) => v.length>0&&v.length<=limite&&!/[\x00-\x1f\x7f]/.test(v)

export function lerInventarioArquivo(texto:string) {
  if(!texto.trim()||new TextEncoder().encode(texto).length>LIMITE_CSV_INVENTARIO)throw new RangeError('Use um CSV UTF-8 não vazio de até 100 KB.')
  type Linha={record:string[];info:{lines:number}}
  let linhas:Linha[]
  try{linhas=parse(texto,{delimiter:';',bom:true,trim:true,skip_empty_lines:true,relax_column_count:false,max_record_size:650,info:true}) as unknown as Linha[]}
  catch{throw new RangeError('CSV inválido. Confira o ponto e vírgula, as aspas e o número de colunas.')}
  const cols=linhas[0]?.record??[]
  if(cols.length!==3||cols.some((c,i)=>c.toLowerCase()!==['local','sku','quantidade'][i]))throw new RangeError('Use o cabeçalho local;sku;quantidade.')
  if(linhas.length<2||linhas.length>501)throw new RangeError('Inclua de 1 a 500 linhas por arquivo.')
  const distintos=new Set<string>()
  return linhas.slice(1).map(({record:[localBruto,skuBruto,q],info:{lines:linha}}):LinhaInventario=>{
    const local=localBruto.trim(),sku=skuBruto.trim()
    if(!valido(local,60)||!valido(sku,100)||!/^(0|[1-9]\d{0,6})$/.test(q))throw new RangeError('Confira local, SKU e quantidade inteira na linha '+linha+'.')
    const item={local,sku,quantidade:Number(q)},chave=id(item)
    if(distintos.has(chave))throw new RangeError('SKU repetido no mesmo local na linha '+linha+'. Use a quantidade consolidada.')
    distintos.add(chave)
    return item
  })
}

export function compararInventario(saldo:readonly LinhaInventario[], contagem:readonly LinhaInventario[]) {
  const b=new Map(saldo.map(x=>[id(x),x]))
  const c=new Map(contagem.map(x=>[id(x),x]))
  const totais:Record<StatusInventario,number>={CONFERE:0,FALTA:0,SOBRA:0,SO_SALDO:0,SO_CONTAGEM:0}
  const linhas=[...new Set([...b.keys(),...c.keys()])].map((chave):ComparacaoInventario=>{
    const a=b.get(chave),f=c.get(chave)
    const esperado=a?.quantidade??null,contado=f?.quantidade??null
    const diferenca=esperado===null||contado===null?null:contado-esperado
    const status:StatusInventario=esperado===null?'SO_CONTAGEM':contado===null?'SO_SALDO':diferenca===0?'CONFERE':(diferenca??0)<0?'FALTA':'SOBRA'
    totais[status]++
    const {local,sku}=(a??f)!
    return {local,sku,esperado,contado,diferenca,status}
  }).sort((a,b2)=>a.local.localeCompare(b2.local,'pt-BR')||a.sku.localeCompare(b2.sku,'pt-BR'))
  return {linhas,totais}
}
