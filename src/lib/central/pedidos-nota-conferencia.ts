import type { PedidoArquivo } from './pedidos-arquivo'
import type { PreviaNfeEntrada } from './nfe-entrada'

export function conferirItensPedidoNota(pedido:PedidoArquivo,nota:PreviaNfeEntrada){
 const pontos:string[]=[]
 if(nota.itens.some(i=>i.pedidoInformado!==pedido.pedido))pontos.push('O número do pedido não consta em todos os itens do XML. Confira o vínculo manualmente.')
 if(nota.ambiente!=='1')pontos.push('O XML informa ambiente de homologação.')
 if(nota.diferencaProdutos!==0)pontos.push('A soma dos itens diverge do total de produtos do XML.')
 if(['PENDENTE','CANCELADO','DEVOLVIDO','ESTORNADO'].includes(pedido.status))pontos.push('O status no CSV exige revisão antes de qualquer lançamento.')
 const vendas=new Map<string,number>(),fiscal=new Map<string,number>()
 for(const i of pedido.itens)vendas.set(i.sku,(vendas.get(i.sku)??0)+i.quantidade)
 for(const i of nota.itens){
  const n=Number(i.quantidade)
  if(!['UN','UND'].includes(i.unidade.trim().toUpperCase())||!Number.isSafeInteger(n)||n>1_000_000){
   pontos.push('Confira a conversão do item '+i.numero+' do XML. Não foi presumida equivalência com a unidade do CSV.')
   continue
  }
  fiscal.set(i.codigo,(fiscal.get(i.codigo)??0)+n)
 }
 for(const [sku,q] of vendas){
  const n=fiscal.get(sku)
  if(n===undefined)pontos.push('SKU '+sku+': sem código idêntico comparável no XML.')
  else if(n!==q)pontos.push('SKU '+sku+': quantidade no CSV ('+q+') difere do XML ('+n+').')
 }
 for(const sku of fiscal.keys())if(!vendas.has(sku))pontos.push('Código '+sku+': não consta no pedido selecionado.')
 return pontos
}
