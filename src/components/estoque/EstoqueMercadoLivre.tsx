'use client'

import { useActionState, useState } from 'react'
import { confirmarEstoqueMl, preverEstoqueMl } from '@/actions/central-ml-estoque'
import type { ResultadoMlEstoque } from '@/lib/central/ml-estoque'

const inicial: ResultadoMlEstoque={ok:false,mensagem:''}
const button='min-h-11 rounded-xl bg-marinho px-4 text-sm font-bold text-white disabled:opacity-50'
const campo='mt-1 block min-h-11 w-full min-w-0 rounded-lg border border-[#8A8270] bg-white px-2 text-sm'

function Confirmar({previa}:{previa:ResultadoMlEstoque}){
 const [res,act,pendente]=useActionState(confirmarEstoqueMl,inicial)
 return <form action={act} className="mt-4 flex flex-wrap items-center gap-3">
  <input type="hidden" name="de" value={previa.de}/><input type="hidden" name="ate" value={previa.ate}/>
  <input type="hidden" name="assinatura" value={previa.assinatura}/>
  <button type="submit" className={button} disabled={pendente||res.ok}>{pendente?'Registrando…':'Confirmar baixas no estoque próprio'}</button>
  {res.mensagem&&<p role={res.ok?'status':'alert'} className={res.ok?'text-sm text-emerald-800':'text-sm text-red-800'}>{res.mensagem}</p>}
  {res.ok&&!!res.linhas?.length&&<ul className="w-full list-disc pl-5 text-xs text-red-800">
   {res.linhas.map(l=><li key={JSON.stringify([l.pedido,l.item])}>Pedido {l.pedido} · item {l.item} · {l.sku||'sem SKU'}: {l.detalhe}</li>)}
  </ul>}
 </form>
}

export function EstoqueMercadoLivre({hoje}:{hoje:string}){
 const [de,setDe]=useState(hoje)
 const [ate,setAte]=useState(hoje)
 const [res,act,pendente]=useActionState(preverEstoqueMl,inicial)
 const fresca=res.de===de&&res.ate===ate
 const linhas=fresca?res.linhas??[]:[]
 const aptas=linhas.filter(l=>l.resultado==='APTA').length
 const full=linhas.filter(l=>l.resultado==='FULL').length
 const registradas=linhas.filter(l=>l.resultado==='JÁ REGISTRADA').length
 return <div className="space-y-4">
  <form action={act} className="rounded-[14px] border border-[#E7E1D2] bg-white p-4 sm:p-5">
   <h2 className="font-bold text-marinho">Consultar pedidos sincronizados</h2>
   <p className="mt-1 text-sm text-[#5B6472]">Escolha até 14 dias, a partir da abertura do estoque próprio. Não consulta a API nem grava nada nesta etapa.</p>
   <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
    <label className="min-w-0 text-sm font-semibold">De<input className={campo} type="date" name="de" value={de} onChange={e=>setDe(e.target.value)} max={hoje} required/></label>
    <label className="min-w-0 text-sm font-semibold">Até<input className={campo} type="date" name="ate" value={ate} onChange={e=>setAte(e.target.value)} max={hoje} required/></label>
    <button type="submit" className={button} disabled={pendente}>{pendente?'Consultando…':'Gerar prévia'}</button>
   </div>
   {res.mensagem&&(!res.ok||fresca)&&<p role={res.ok?'status':'alert'} className="mt-2 text-sm text-[#3B4656]">{res.mensagem}</p>}
  </form>
  {linhas.length>0&&<section className="rounded-[14px] border border-[#E7E1D2] bg-white p-4 sm:p-5">
   <h2 className="font-bold text-marinho">Revisar baixas</h2>
   <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
    {[['Prontas para baixar',aptas],['Full separado',full],['Já registradas',registradas],['Fora da baixa',linhas.length-aptas-full-registradas]].map(([label,n])=>
     <div key={label} className="rounded-xl bg-[#F6F3EC] p-3"><p className="text-xs font-semibold text-[#3B4656]">{label}</p><p className="font-mono text-xl font-bold text-marinho">{n}</p></div>)}
   </div>
   <ul className="mt-3 divide-y divide-slate-200">
    {linhas.map(l=><li key={JSON.stringify([l.pedido,l.item])} className="grid gap-1 py-3 text-sm sm:grid-cols-[1fr_1fr]">
     <div className="min-w-0 break-words"><p className="font-semibold text-marinho">{l.sku||'Sem SKU'} · {l.quantidade} un.</p><p className="text-xs text-[#5B6472]">Pedido {l.pedido} · {l.item} · {l.data.split('-').reverse().join('/')}</p></div>
     <div><p className={l.resultado==='BLOQUEADA'?'text-xs font-bold text-red-800':'text-xs font-bold text-marinho'}>{l.resultado}</p><p className="text-xs text-[#5B6472]">{l.detalhe}</p></div>
    </li>)}
   </ul>
   {res.confirmavel&&<Confirmar key={res.assinatura} previa={res}/>}
  </section>}
 </div>
}
