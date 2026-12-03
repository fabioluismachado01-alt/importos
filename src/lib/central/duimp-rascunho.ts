export type ItemDuimp={item:string;sku:string;descricao:string;ncm:string;quantidade:string;unidade:string;valor:string}
export type RascunhoDuimp={numero:string;dataRegistro:string;dataDesembaraco:string;ufDesembaraco:string;localDesembaraco:string;via:string;itens:ItemDuimp[]}
export const novoItemDuimp=():ItemDuimp=>({item:'',sku:'',descricao:'',ncm:'',quantidade:'',unidade:'',valor:''})
export const novoRascunhoDuimp=():RascunhoDuimp=>({numero:'',dataRegistro:'',dataDesembaraco:'',ufDesembaraco:'',localDesembaraco:'',via:'',itens:[novoItemDuimp()]})
export const viasDuimp=[['1','Marítima'],['2','Fluvial'],['3','Lacustre'],['4','Aérea'],['5','Postal'],['6','Ferroviária'],['7','Rodoviária'],['8','Conduto ou rede de transmissão'],['9','Meios próprios'],['10','Entrada/saída ficta'],['11','Courier'],['12','Em mãos'],['13','Por reboque']] as const
export const ufsDuimp='AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ')
export const normalizarNumeroDuimp=(v:string)=>v.trim().toUpperCase().replace(/[ .-]/g,'')
function dataValida(v:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false
 const d=new Date(v+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v
}
function moeda(v:string):bigint|null {
 const m=/^(\d{1,13})(?:,(\d{1,2}))?$/.exec(v.trim())
 return m?BigInt(m[1])*BigInt(100)+BigInt((m[2]??'').padEnd(2,'0')):null
}
export function revisarRascunhoDuimp(r:RascunhoDuimp){
 const numero=normalizarNumeroDuimp(r.numero),pendencias:string[]=[]
 if(!/^\d{2}BR\d{11}$/.test(numero))pendencias.push('Informe o número da DUIMP no formato AA + BR + 10 dígitos sequenciais + dígito verificador.')
 if(!dataValida(r.dataRegistro))pendencias.push('Informe a data de registro da declaração.')
 if(!dataValida(r.dataDesembaraco))pendencias.push('Informe a data de desembaraço.')
 else if(dataValida(r.dataRegistro)&&r.dataDesembaraco<r.dataRegistro)pendencias.push('O desembaraço informado é anterior ao registro.')
 if(!ufsDuimp.includes(r.ufDesembaraco))pendencias.push('Informe a UF de desembaraço.')
 if(!r.localDesembaraco.trim())pendencias.push('Informe o local de desembaraço.')
 if(!viasDuimp.some(([codigo])=>codigo===r.via))pendencias.push('Informe a via de transporte que consta na declaração.')
 if(!r.itens.length||r.itens.length>100)pendencias.push('Inclua de 1 a 100 itens neste rascunho.')
 const numeros=new Set<number>()
 let total=BigInt(0),temValor=false
 for(const [i,item] of r.itens.entries()){
  const n=Number(item.item.trim()), nome='Linha '+(i+1)+': '
  if(!/^\d{1,5}$/.test(item.item.trim())||n<1)pendencias.push(nome+'informe o número do item na DUIMP.')
  else if(numeros.has(n))pendencias.push(nome+'número de item repetido.')
  else numeros.add(n)
  if(!item.descricao.trim())pendencias.push(nome+'informe a descrição.')
  if(!/^\d{8}$/.test(item.ncm.trim()))pendencias.push(nome+'informe o NCM de 8 dígitos.')
  if(!/^\d{1,11}(?:,\d{1,4})?$/.test(item.quantidade.trim())||Number(item.quantidade.replace(',','.'))<=0||!item.unidade.trim())pendencias.push(nome+'informe quantidade comercial positiva e unidade.')
  const centavos=moeda(item.valor)
  if(centavos===null)pendencias.push(nome+'informe o valor total comercial em reais (ex.: 1234,56).')
  else{total+=centavos;temValor=true}
 }
 const somaInformada=temValor?(total/BigInt(100)).toLocaleString('pt-BR')+','+(total%BigInt(100)).toString().padStart(2,'0'):null
 return {numero,pendencias,somaInformada}
}
