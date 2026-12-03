'use client'
import { useState } from 'react'
import { novoItemDuimp,novoRascunhoDuimp,revisarRascunhoDuimp,ufsDuimp,viasDuimp,type ItemDuimp,type RascunhoDuimp } from '@/lib/central/duimp-rascunho'
const campo='mt-1 block w-full min-w-0 rounded-lg border border-[#8A8270] bg-white px-3 py-2 text-base text-marinho'
const card='min-w-0 rounded-xl border border-slate-200 bg-white p-4'
const botao='rounded-[10px] bg-marinho px-4 py-2 text-sm font-semibold text-white'
const campos=[['item','Item da DUIMP',5],['sku','SKU interno (opcional)',100],['descricao','Descrição',160],['ncm','NCM',8],['quantidade','Quantidade comercial',16],['unidade','Unidade comercial',12],['valor','Valor comercial total em R$',16]] as const
export function DuimpRascunho(){
 const [r,setR]=useState(novoRascunhoDuimp)
 const [revisar,setRevisar]=useState(false)
 const resultado=revisar?revisarRascunhoDuimp(r):null
 function cab(k:Exclude<keyof RascunhoDuimp,'itens'>,v:string){setR(a=>({...a,[k]:v}));setRevisar(false)}
 function itens(fn:(a:ItemDuimp[])=>ItemDuimp[]){setR(a=>({...a,itens:fn(a.itens)}));setRevisar(false)}
 function baixar(){
  if(!resultado)return
  const payload={tipo:'RASCUNHO_INTERNO_SEM_VALOR_FISCAL',versao:1,origem:'Digitado pelo usuário; não consultado no Siscomex',...r,numero:resultado.numero,conferencia:resultado,
   pendenciasFiscais:['Conferir dados e tributos com o documento oficial e a contabilidade.','CFOP, bases, impostos e valores da NF-e não foram definidos nem validados.']}
  const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}))
  const a=document.createElement('a');a.href=url;a.download='rascunho-interno-duimp.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 return <form className="space-y-4" onSubmit={e=>{e.preventDefault();setRevisar(true)}}>
  <section className={card} aria-label="Dados da declaração">
   <h2 className="mb-2 font-bold text-marinho">Dados da declaração</h2>
   <div className="grid gap-3 sm:grid-cols-2">
    <label>Número da DUIMP<input className={campo} value={r.numero} maxLength={24} placeholder="AABR0000000000D" onChange={e=>cab('numero',e.target.value)}/></label>
    <label>Via de transporte<select className={campo} value={r.via} onChange={e=>cab('via',e.target.value)}><option value="">Selecione</option>{viasDuimp.map(([id,nome])=><option key={id} value={id}>{nome}</option>)}</select></label>
    <label>Data de registro<input type="date" className={campo} value={r.dataRegistro} onChange={e=>cab('dataRegistro',e.target.value)}/></label>
    <label>Data de desembaraço<input type="date" className={campo} value={r.dataDesembaraco} onChange={e=>cab('dataDesembaraco',e.target.value)}/></label>
    <label>UF de desembaraço<select className={campo} value={r.ufDesembaraco} onChange={e=>cab('ufDesembaraco',e.target.value)}><option value="">Selecione</option>{ufsDuimp.map(uf=><option key={uf}>{uf}</option>)}</select></label>
    <label>Local de desembaraço<input className={campo} maxLength={120} value={r.localDesembaraco} onChange={e=>cab('localDesembaraco',e.target.value)}/></label>
   </div>
  </section>
  <section className="space-y-2" aria-label="Itens da declaração">
   {r.itens.map((d,i)=><fieldset className={card} key={i}><legend className="px-2 font-bold text-marinho">Linha {i+1}</legend>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{campos.map(([k,nome,max])=><label className="min-w-0 text-sm" key={k}>{nome}<input className={campo} maxLength={max} inputMode={k==='item'||k==='ncm'?'numeric':k==='valor'||k==='quantidade'?'decimal':'text'} value={d[k]} onChange={e=>{const v=e.target.value;itens(a=>a.map((x,j)=>j===i?{...x,[k]:v}:x))}}/></label>)}</div>
    {r.itens.length>1&&<button className="mt-2 text-sm font-semibold text-marinho underline" type="button" onClick={()=>itens(a=>a.filter((_,j)=>j!==i))}>Remover linha {i+1}</button>}
   </fieldset>)}
   <button type="button" disabled={r.itens.length>=100} className={botao+' disabled:opacity-50'} onClick={()=>itens(a=>[...a,novoItemDuimp()])}>Adicionar item</button>
  </section>
  <button type="submit" className={botao}>Conferir rascunho</button>
  {resultado&&<section className={card} aria-label="Conferência do rascunho">
   <p role="status" className="font-bold text-marinho">{resultado.pendencias.length?resultado.pendencias.length+' pendências no preenchimento':'Campos básicos preenchidos; revisão fiscal pendente'}</p>
   <p className="mt-2 text-sm">Soma dos valores comerciais informados: {resultado.somaInformada===null?'não informada':'R$ '+resultado.somaInformada}. Não é o valor total da NF-e.</p>
   {resultado.pendencias.length>0&&<ul className="mt-2 list-disc space-y-1 rounded-lg bg-amber-50 px-7 py-3 text-sm text-amber-900">{resultado.pendencias.map(p=><li key={p}>{p}</li>)}</ul>}
   <p className="my-3 text-sm">Só o formato do número foi conferido. Valide o dígito e os dados na declaração oficial. A contabilidade ainda precisa conferir CFOP, bases, tributos e valores da nota.</p>
   <button type="button" className={botao} onClick={baixar}>Baixar rascunho interno (JSON)</button>
  </section>}
 </form>
}
