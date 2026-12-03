import type { PreviaNfeEntrada } from './nfe-entrada'
import { conferirCobrancaNfe, conferirItemNfe } from './nfe-conferencia'
import { normalizarCnpjFiscal, normalizarSkuFiscal } from './fiscal-registro'

export type EntradaSimulacaoNfe = {sku:string; quantidade:string; custo:string; naoEstocavel:boolean; motivo:string}
export type ReferenciaSimulacaoNfe = {cnpj:string|null; produtos:readonly {sku_interno:string|null}[]}

const dezMil=BigInt(10_000)

function lerCusto(valor:string):bigint|null {
 const s=valor.trim()
 if(!/^(?:\d{1,9}|\d{1,3}(?:\.\d{3}){1,2})(?:,\d{1,4})?$/.test(s))return null
 const [reais,decimais='']=s.replaceAll('.','').split(',')
 const custo=BigInt(reais)*dezMil+BigInt(decimais.padEnd(4,'0'))
 return custo>BigInt(0)?custo:null
}

export function simularEntradaNfe(nota:PreviaNfeEntrada, dados:Readonly<Partial<Record<number,EntradaSimulacaoNfe>>>, ref?:ReferenciaSimulacaoNfe) {
 const gerais:string[]=[]
 if(nota.finalidade==='4')gerais.push('Use a área de devoluções para conferir esta NF-e.')
 if(nota.direcaoEmitente!=='1')gerais.push('O XML não indica uma saída do fornecedor.')
 if(nota.diferencaProdutos!==0)gerais.push('O total dos produtos da nota diverge da soma das linhas.')
 if(ref){
  const cnpj=normalizarCnpjFiscal(ref.cnpj)
  if(!cnpj)gerais.push('O CNPJ da empresa ainda precisa ser cadastrado.')
  else if(cnpj!==nota.docDestinatario||cnpj===nota.docEmitente)gerais.push('A nota não corresponde a uma compra de fornecedor para a empresa cadastrada.')
 }
 const catalogo=new Map<string,number>()
 for(const p of ref?.produtos??[]){
  if(!p.sku_interno?.trim())continue
  const sku=normalizarSkuFiscal(p.sku_interno)
  catalogo.set(sku,(catalogo.get(sku)??0)+1)
 }
 const estoque=nota.itens.map(item=>{
  const d=dados[item.numero]
  const pendencias:string[]=[]
  const itemComercial=conferirItemNfe(item)
  if(d?.naoEstocavel){
   const motivo=d.motivo.trim()
   if(motivo.length<3||motivo.length>160)pendencias.push('Explique por que o item não entra no estoque.')
   return {numero:item.numero, nome:item.nome, pendencias, exclusao:pendencias.length?null:motivo, entrada:null}
  }
  const sku=normalizarSkuFiscal(d?.sku??'')
  if(!sku||sku.length>100)pendencias.push('Informe o SKU interno.')
  else if(ref&&catalogo.get(sku)!==1)pendencias.push(catalogo.has(sku)?'O SKU está repetido no catálogo.':'O SKU não consta no catálogo ativo.')
  const q=d?.quantidade.trim()??''
  const quantidade=/^\d{1,7}$/.test(q)?Number(q):0
  if(quantidade<1||quantidade>1_000_000)pendencias.push('Informe entre 1 e 1.000.000 de unidades para o estoque.')
  if(quantidade>0&&(itemComercial.exigeConversao||quantidade!==Number(item.quantidade))&&
    ((d?.motivo.trim().length??0)<3||(d?.motivo.trim().length??0)>160)){
   pendencias.push('Explique a conversão ou a diferença de quantidade.')
  }
  const custo=lerCusto(d?.custo??'')
  if(custo===null)pendencias.push('Informe o custo por unidade de estoque, maior que zero, com até quatro casas decimais.')
  return {numero:item.numero,nome:item.nome,pendencias,exclusao:null,
   entrada:!pendencias.length&&custo!==null?{sku,quantidade,custo,subtotal:custo*BigInt(quantidade),motivo:d?.motivo.trim()??''}:null}
 })
 const entradas=estoque.flatMap(i=>i.entrada?[i.entrada]:[])
 const unidades=entradas.reduce((s,i)=>s+i.quantidade,0)
 const totalEstoque=entradas.reduce((s,i)=>s+i.subtotal,BigInt(0))
 const estoqueCompleto=gerais.length===0&&estoque.every(i=>i.pendencias.length===0)
 const cobranca=conferirCobrancaNfe(nota)
 const pendenciasFinanceiro=[...gerais,...cobranca.pendencias]
 const parcelas=pendenciasFinanceiro.length?[]:cobranca.parcelas
 return {gerais,estoque,estoqueCompleto,unidades,totalEstoque,parcelas,
  totalPagar:parcelas.length?cobranca.total:null,pendenciasFinanceiro}
}

export function formatarValorSimulado(valor:bigint, casas:2|4) {
 const divisor=casas===2?BigInt(100):dezMil
 return 'R$ '+(valor/divisor).toLocaleString('pt-BR')+','+(valor%divisor).toString().padStart(casas,'0')
}
