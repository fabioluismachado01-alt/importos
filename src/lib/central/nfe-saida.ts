import { normalizarCnpjFiscal } from './fiscal-registro'
import { lerPreviaNfe } from './nfe-entrada'

export function lerNfeSaidaXml(xml:string) {
 const nota=lerPreviaNfe(xml)
 if(nota.direcaoEmitente!=='1'||nota.finalidade!=='1')throw new RangeError('Selecione uma NF-e nacional de saída com finalidade normal.')
 return nota
}

export function conferirPedidoNfe(nota:ReturnType<typeof lerNfeSaidaXml>, dados:{cnpj:string;pedido:string;total:string}) {
 const pendencias:string[]=[]
 const cnpj=normalizarCnpjFiscal(dados.cnpj)
 const pedido=dados.pedido.trim()
 if(!cnpj)pendencias.push('Informe o CNPJ esperado do emitente.')
 else if(cnpj!==nota.docEmitente)pendencias.push('O CNPJ emitente do XML difere do CNPJ informado.')
 if(!pedido)pendencias.push('Informe o identificador do pedido para comparar.')
 const declarados=[...new Set(nota.itens.flatMap(i=>i.pedidoInformado?[i.pedidoInformado]:[]))]
 if(!declarados.length)pendencias.push('Nenhum item traz número de pedido no XML. O vínculo precisa de conferência manual.')
 else if(pedido&&!declarados.includes(pedido))pendencias.push('O número do pedido informado não consta nos itens do XML.')
 if(declarados.length>1)pendencias.push('O XML declara mais de um número de pedido. Confira os itens separadamente.')
 if(declarados.length&&nota.itens.some(i=>!i.pedidoInformado))pendencias.push('Nem todos os itens declaram número de pedido.')
 if(nota.ambiente!=='1')pendencias.push('O XML declara ambiente de homologação.')
 if(nota.diferencaProdutos!==0)pendencias.push('A soma dos itens diverge do total de produtos informado.')
 const valor=dados.total.trim().replaceAll('.','')
 const monetario=/^(\d{1,12})(?:,(\d{1,2}))?$/.exec(valor)
 const padraoMonetario=/^(?:\d{1,12}|\d{1,3}(?:\.\d{3}){1,3})(?:,\d{1,2})?$/
 if(dados.total.trim()){
  if(!monetario||!padraoMonetario.test(dados.total.trim()))pendencias.push('Informe o valor bruto no formato 1.234,56.')
  else {
   const centavos=BigInt(monetario[1])*BigInt(100)+BigInt((monetario[2]??'').padEnd(2,'0'))
   if(centavos!==BigInt(nota.totais.nota))pendencias.push('O valor bruto informado difere do total da NF-e. Não use o repasse líquido do marketplace na comparação.')
  }
 }
 return {pendencias,declarados}
}
