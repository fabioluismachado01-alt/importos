'use client'
import { useRef,useState } from 'react'
import { Nome, Numero, usePrivacidade } from '@/components/privacidade/Privacidade'
import { Dinheiro } from '@/components/central/Numeros'
import { ocultaNome } from '@/lib/privacidade'
import { decodificarXmlNfe,LIMITE_PREVIA_NFE,type PreviaNfeEntrada } from '@/lib/central/nfe-entrada'
import { conferirPedidoNfe,lerNfeSaidaXml } from '@/lib/central/nfe-saida'

const campo='mt-1 block w-full min-w-0 rounded-lg border border-[#8A8270] px-3 py-2 text-base text-marinho'
export function SaidaMarketplaceXml(){
 const oculto=ocultaNome(usePrivacidade().nivel)
 const [nota,setNota]=useState<PreviaNfeEntrada|null>(null)
 const [erro,setErro]=useState('')
 const [resultado,setResultado]=useState<ReturnType<typeof conferirPedidoNfe>|null>(null)
 const leitura=useRef(0)
 async function abrir(file?:File){
  const id=++leitura.current
  setNota(null);setErro('');setResultado(null)
  if(!file)return
  try{
   if(file.size>LIMITE_PREVIA_NFE)throw new RangeError('Escolha um XML de até 1 MB.')
   const n=lerNfeSaidaXml(decodificarXmlNfe(await file.arrayBuffer()))
   if(id===leitura.current)setNota(n)
  }catch(e){if(id===leitura.current)setErro(e instanceof Error?e.message:'Não foi possível ler o XML.')}
 }
 return <section className="space-y-4 rounded-[14px] border border-[#E7E1D2] bg-white p-4 sm:p-6">
  <h2 className="text-lg font-bold text-marinho">Conferir uma nota</h2>
  <label className="block text-sm font-semibold text-marinho">XML da NF-e de saída<input className={campo+(oculto?' text-transparent file:text-marinho':'')} type="file" accept=".xml,application/xml,text/xml" onChange={e=>void abrir(e.target.files?.[0])}/></label>
  {erro&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">{erro}</p>}
  {nota&&<>
   <div className="rounded-xl bg-[#F6F3EC] p-3 text-sm">
    <p className="break-words font-bold text-marinho">NF-e <Nome>{Number(nota.numero)}</Nome> · <Nome>{nota.emitente}</Nome></p>
    <p><Numero>{nota.itens.length}</Numero> itens · <Dinheiro centavos={nota.totais.nota} compacto="nunca" /></p>
   </div>
   {oculto&&<p className="text-xs text-[#5B6472]">O modo privacidade oculta os campos de comparação manual. Volte a “Tudo visível” para editar.</p>}
   <form className={oculto?'hidden':'grid gap-3 sm:grid-cols-3'} onChange={()=>setResultado(null)} onSubmit={e=>{
    e.preventDefault()
    const f=new FormData(e.currentTarget)
    setResultado(conferirPedidoNfe(nota,{cnpj:String(f.get('cnpj')??''),pedido:String(f.get('pedido')??''),total:String(f.get('total')??'')}))
   }}>
    <label className="min-w-0 text-sm font-semibold">CNPJ esperado do emitente<input className={campo} name="cnpj" maxLength={22}/></label>
    <label className="min-w-0 text-sm font-semibold">Número do pedido<input className={campo} name="pedido" maxLength={100}/></label>
    <label className="min-w-0 text-sm font-semibold">Valor bruto da venda (opcional)<input className={campo} name="total" maxLength={21} inputMode="decimal" placeholder="0,00"/></label>
    <div className="sm:col-span-3"><button className="rounded-[10px] bg-marinho px-4 py-2 text-sm font-bold text-white">Conferir com o pedido</button></div>
   </form>
   {resultado&&<div role="status" className="space-y-2 rounded-xl bg-[#F6F3EC] p-3 text-sm">
    <p className="font-bold">{resultado.pendencias.length?'Pedido precisa de conferência':'Os dados informados batem com o XML'}</p>
    {resultado.declarados.length>0&&<p className="break-words">Pedidos declarados: <Nome>{resultado.declarados.join(', ')}</Nome></p>}
    {resultado.pendencias.length>0&&!oculto&&<ul className="list-disc space-y-1 pl-4">{resultado.pendencias.map(p=><li key={p}>{p}</li>)}</ul>}
   </div>}
  </>}
  <p className="text-xs text-[#3B4656]">É uma conferência manual. O arquivo fica no navegador. Não há consulta de pedido, validação na SEFAZ, emissão ou lançamento.</p>
 </section>
}
