import type { ItemNfeEntrada, PreviaNfeEntrada } from './nfe-entrada'

function inteiroEscalado(valor:string,escala:number) {
 const [i,f='']=valor.split('.')
 return BigInt(i+f.padEnd(escala,'0'))
}

export function conferirItemNfe(item:ItemNfeEntrada){
 const q=inteiroEscalado(item.quantidade,4)
 const total=BigInt(item.totalCentavos)
 // Valor bruto em reais por unidade comercial, arredondado a quatro casas, sem ponto flutuante.
 const bruto=(total*BigInt(1_000_000)+q/BigInt(2))/q
 const calculado=(bruto/BigInt(10_000)).toString()+'.'+(bruto%BigInt(10_000)).toString().padStart(4,'0')
 const declarado=item.unitarioDeclarado===null?null:inteiroEscalado(item.unitarioDeclarado,10)
 // Comparação operacional em centavos, não reproduz todas as tolerâncias fiscais.
 const pelaNota=declarado===null?null:(declarado*q+BigInt(500_000_000_000))/BigInt(1_000_000_000_000)
 return {calculado,divergeUnitario:pelaNota!==null&&pelaNota!==total,
  exigeConversao:!['UN','UND'].includes(item.unidade.trim().toUpperCase())||q%BigInt(10_000)!==BigInt(0)}
}

export function conferirCobrancaNfe(nota:PreviaNfeEntrada) {
 const cobr=nota.cobranca
 const parcelas=cobr?.parcelas??[]
 const liquido=cobr?.fatura?.liquido??null
 const total=parcelas.reduce((s,p)=>s+BigInt(p.centavos),BigInt(0))
 const ids=new Set<string>()
 let ultima=''
 const pendencias:string[]=[]
 if(!parcelas.length)pendencias.push('O XML não declara parcelas. Confira as condições da compra; nenhuma data foi presumida.')
 if(parcelas.length&&liquido===null)pendencias.push('Falta o valor líquido da fatura para conferir a soma das parcelas.')
 if(parcelas.length&&liquido!==null&&total!==BigInt(liquido))pendencias.push('A soma das parcelas não confere com o valor líquido da fatura.')
 if(liquido!==null&&liquido!==nota.totais.nota)pendencias.push('O valor líquido da fatura difere do total da NF-e. Confira com o documento de cobrança.')
 if(cobr?.fatura?.original!=null&&liquido!==null&&cobr.fatura.original-(cobr.fatura.desconto??0)!==liquido)pendencias.push('O valor original menos o desconto não confere com o valor líquido da fatura.')
 for(const [i,p] of parcelas.entries()){
   const n=i+1
   if(!p.numero)pendencias.push('Parcela '+n+': número não informado.')
   else if(ids.has(p.numero))pendencias.push('Parcela '+n+': número repetido.')
   else ids.add(p.numero)
   if(p.centavos===0)pendencias.push('Parcela '+n+': valor zerado.')
   if(!p.vencimento)pendencias.push('Parcela '+n+': vencimento não informado.')
   else {
    if(p.vencimento<nota.emissao)pendencias.push('Parcela '+n+': vencimento anterior à emissão.')
    if(p.vencimento<ultima)pendencias.push('Parcela '+n+': vencimento fora da ordem informada.')
    ultima=p.vencimento
   }
 }
 return {parcelas,liquido,total,pendencias}
}
