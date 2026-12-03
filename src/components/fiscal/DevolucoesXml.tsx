'use client'
import { useRef,useState } from 'react'
import { conferirDevolucaoNfe,lerDevolucaoNfe } from '@/lib/central/nfe-devolucao'
import { decodificarXmlNfe,lerPreviaNfe,LIMITE_PREVIA_NFE,type PreviaNfeEntrada } from '@/lib/central/nfe-entrada'
type Estado={arquivo?:{nome:string;nota:PreviaNfeEntrada};erro?:string;lendo?:boolean}
const reais=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'})
function useCampoXml(titulo:string,leitor:(xml:string)=>PreviaNfeEntrada){
 const [e,setE]=useState<Estado>({})
 const seq=useRef(0)
 async function abrir(f?:File){
  const s=++seq.current
  if(!f){setE({});return}
  setE({lendo:true})
  try{
   if(f.size>LIMITE_PREVIA_NFE)throw new RangeError('Use um XML de até 1 MB.')
   const nota=leitor(decodificarXmlNfe(await f.arrayBuffer()))
   if(s===seq.current)setE({arquivo:{nome:f.name,nota}})
  }catch(err){if(s===seq.current)setE({erro:err instanceof Error?err.message:'Não foi possível ler o XML.'})}
 }
 return {nota:e.arquivo?.nota,campo:<label className="block min-w-0 space-y-1 text-sm font-bold text-marinho">
  <span>{titulo}</span>
  <input type="file" accept=".xml,text/xml,application/xml" onChange={event=>void abrir(event.currentTarget.files?.[0])} className="block w-full min-w-0 rounded-lg border border-[#8A8270] p-2 text-sm font-normal"/>
  {e.lendo&&<span role="status" className="block text-xs font-normal">Lendo XML…</span>}
  {e.erro&&<span role="alert" className="block rounded-lg bg-red-50 p-2 text-xs font-normal text-red-800">{e.erro}</span>}
  {e.arquivo&&<span className="block break-all text-xs font-normal">Carregado: {e.arquivo.nome}</span>}
 </label>}
}
export function DevolucoesXml(){
 const retorno=useCampoXml('XML de devolução',lerDevolucaoNfe)
 const origem=useCampoXml('XML da nota de origem (opcional)',lerPreviaNfe)
 const n=retorno.nota
 const r=n?conferirDevolucaoNfe(n,origem.nota):null
 return <section className="space-y-4 rounded-[14px] border border-[#E7E1D2] bg-white p-4 sm:p-6">
  <p className="text-sm text-[#3B4656]">Os arquivos ficam no navegador. Esta tela não consulta a SEFAZ, não emite NF-e e não mexe no estoque ou no financeiro.</p>
  <div className="grid gap-3 sm:grid-cols-2">{retorno.campo}{origem.campo}</div>
  {n&&r&&<div className="space-y-3">
   <div className="rounded-xl bg-[#F6F3EC] p-3 text-sm"><p className="break-words font-bold text-marinho">NF-e {Number(n.numero)} · {n.emitente}</p><p className="break-words">{n.itens.length} itens · {reais.format(n.totais.nota/100)} · {n.ambiente==='2'?'Homologação':'Produção indicada'}</p></div>
   <h2 className="font-bold text-marinho">NF-e referenciadas</h2>
   {r.referencias.length>0&&<ul className="space-y-1 font-mono text-xs">{r.referencias.map(k=><li className="break-all" key={k}>{k}</li>)}</ul>}
   <p role="status" className="text-sm font-semibold text-marinho">{origem.nota?(r.chaveConfere?'A chave da origem consta nas referências.':'A chave da origem não confere com as referências.'):'Carregue a nota de origem para comparar chave, partes e quantidades.'}</p>
   {r.alertas.length>0&&<ul aria-label="Pontos para conferir" className="list-disc space-y-1 rounded-lg bg-amber-50 py-3 pl-7 pr-3 text-sm text-amber-900">{r.alertas.map(a=><li key={a} className="break-words">{a}</li>)}</ul>}
   <h2 className="font-bold text-marinho">Itens devolvidos</h2>
   <ul className="divide-y divide-slate-200">{n.itens.map(i=><li className="break-words py-2 text-sm" key={i.numero}><strong>{i.numero}. {i.nome}</strong><p className="text-xs">{i.codigo} · {i.quantidade.replace('.',',')} {i.unidade} · {reais.format(i.totalCentavos/100)}</p></li>)}</ul>
  </div>}
 </section>
}
