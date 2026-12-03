import type { PreviaNfeEntrada } from './nfe-entrada'

export type ProdutoFiscal = { id:string; sku_interno:string|null; nome:string }
export type VinculoFiscal = { numero:number; produtoId:string; sku:string; nome:string }
export type ResumoRegistroFiscal = {
  id:string; chave:string; numero:string; serie:string; ambiente:string; emitente:string;
  emissao:string; criadoEm:string; quantidadeItens:number; totalCentavos:number
}
export type ContextoRegistroFiscal = {
  empresa:{nome:string; cnpj:string|null}|null; produtos:ProdutoFiscal[]; registros:ResumoRegistroFiscal[]
}

export const normalizarSkuFiscal=(sku:string)=>sku.trim().toUpperCase()
export const podeRegistrarFiscal=(role:string|undefined)=>role==='OWNER'||role==='ADMIN'

export function normalizarCnpjFiscal(cnpj:string|null|undefined) {
  const valor=cnpj?.trim().toUpperCase().replace(/[./-]/g,'')??''
  return /^[A-Z0-9]{12}\d{2}$/.test(valor)?valor:null
}

export function conferirRegistroFiscal(nota:PreviaNfeEntrada, cnpj:string|null|undefined) {
  if(nota.finalidade==='4')throw new RangeError('Use a área de devoluções para conferir esta NF-e.')
  const esperado=normalizarCnpjFiscal(cnpj)
  if(!esperado)throw new RangeError('Cadastre o CNPJ da empresa antes de registrar a nota.')
  if(nota.docDestinatario!==esperado)throw new RangeError('O CNPJ do destinatário não corresponde ao da empresa cadastrada.')
  if(nota.docEmitente===esperado||nota.direcaoEmitente!=='1')throw new RangeError('Esta etapa aceita somente NF-e de saída de outro emitente para a sua empresa.')
  if(nota.diferencaProdutos!==0)throw new RangeError('O total de produtos informado diverge da soma dos itens. A nota não foi registrada.')
}

export function lerVinculosFiscais(json:string, itens:PreviaNfeEntrada['itens']) {
  let v:unknown
  try{v=JSON.parse(json)}catch{throw new RangeError('Os vínculos enviados são inválidos.')}
  if(!Array.isArray(v)||v.length!==itens.length)throw new RangeError('Vincule todos os itens da nota.')
  const esperados=new Set(itens.map(i=>i.numero))
  const codigos=new Map<number,string>()
  for(const i of v){
    if(!Array.isArray(i)||i.length!==2||!Number.isInteger(i[0])||!esperados.delete(i[0])
      ||typeof i[1]!=='string'||i[1].length>100||!i[1].trim())throw new RangeError('Informe um SKU válido para cada item da nota.')
    codigos.set(i[0],normalizarSkuFiscal(i[1]))
  }
  return codigos
}

export function vincularSkusFiscais(codigos:Map<number,string>, produtos:ProdutoFiscal[]):VinculoFiscal[] {
  const indice=new Map<string,ProdutoFiscal|null>()
  for(const p of produtos){
    if(!p.sku_interno?.trim())continue
    const sku=normalizarSkuFiscal(p.sku_interno)
    indice.set(sku,indice.has(sku)?null:p)
  }
  return [...codigos].sort(([a],[b])=>a-b).map(([numero,sku])=>{
    const produto=indice.get(sku)
    if(produto===null)throw new RangeError('O item '+numero+' tem um SKU ambíguo no catálogo. Corrija o cadastro antes de registrar.')
    if(!produto||!produto.sku_interno)throw new RangeError('O SKU do item '+numero+' não corresponde a um produto ativo do catálogo.')
    return {numero,produtoId:produto.id,sku:produto.sku_interno,nome:produto.nome}
  })
}
