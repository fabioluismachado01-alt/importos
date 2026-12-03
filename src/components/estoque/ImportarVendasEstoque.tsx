'use client'

import { useActionState, useState } from 'react'
import { Nome, Numero } from '@/components/privacidade/Privacidade'
import { confirmarVendasEstoque, preverVendasEstoque } from '@/actions/central-vendas-estoque'
import type { ResultadoVendasEstoque } from '@/lib/central/vendas-estoque'

const inicial: ResultadoVendasEstoque={ok:false,mensagem:''}
const botão='min-h-11 rounded-[10px] bg-marinho px-4 text-sm font-bold text-white disabled:opacity-50'

function Confirmar({csv}:{csv:string}) {
  const [res,ouvir,pendente]=useActionState(confirmarVendasEstoque,inicial)
  return <form action={ouvir} className="mt-4 flex flex-wrap items-center gap-3">
    <input type="hidden" name="csv" value={csv} />
    <button type="submit" className={botão} disabled={pendente||res.ok}>{pendente?'Gravando…':'Confirmar baixas no estoque próprio'}</button>
    {res.mensagem&&<p role={res.ok?'status':'alert'} className={res.ok?'text-sm text-emerald-800':'text-sm text-red-800'}>{res.mensagem}</p>}
    {res.ok&&!!res.linhas?.length&&<ul className="w-full list-disc pl-5 text-xs text-red-800">
      {res.linhas.map(l=><li key={JSON.stringify([l.canal,l.pedido,l.item])}>Pedido <Nome>{l.pedido}</Nome> · item <Nome>{l.item}</Nome> · <Nome>{l.sku}</Nome>: {l.detalhe}</li>)}
    </ul>}
  </form>
}

export function ImportarVendasEstoque({modelo}:{modelo:string}) {
  const [csv,setCsv]=useState('')
  const [res,prever,pendente]=useActionState(preverVendasEstoque,inicial)
  const [erro,setErro]=useState('')
  const fresca=res.csv?.replace(/\r\n?/g,'\n')===csv.replace(/\r\n?/g,'\n')
  async function lerArquivo(file?:File) {
    if(!file)return
    if(file.size>100_000){setErro('Arquivo acima de 100 KB.');return}
    try {setCsv(await file.text());setErro('')}catch{setErro('Não foi possível ler o arquivo.')}
  }
  return <div className="space-y-4">
    <form action={prever} className="space-y-3 rounded-[14px] border border-[#E7E1D2] bg-white p-4 sm:p-6">
      <h2 className="font-bold text-marinho">1. Carregue ou cole o relatório</h2>
      <input aria-label="Carregar arquivo CSV" type="file" accept=".csv,text/csv" onChange={e=>void lerArquivo(e.target.files?.[0])} className="block max-w-full text-sm"/>
      <label className="block text-sm font-semibold text-marinho">CSV padronizado
        <textarea name="csv" rows={6} maxLength={100000} value={csv} onChange={e=>{setCsv(e.target.value);setErro('')}} placeholder={modelo} required
          className="mt-1 w-full rounded-xl border border-[#8A8270] px-3 py-2 font-mono text-xs"/>
      </label>
      <details className="rounded-lg bg-[#F6F3EC] p-3 text-sm">
        <summary className="cursor-pointer font-semibold text-marinho">Ver modelo de CSV</summary>
        <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-all text-xs">{modelo}</pre>
        <p className="mt-2 text-xs text-[#3B4656]">Use a data do pedido e um identificador de item estável. Só o SKU interno exato permite confirmar a baixa. Apelidos do canal apenas indicam como corrigir o arquivo. Use apenas vendas do período coberto pelo estoque próprio.</p>
      </details>
      <button type="submit" disabled={pendente} className={botão}>{pendente?'Validando…':'Gerar prévia'}</button>
      {erro&&<p role="alert" className="text-sm text-red-800">{erro}</p>}
      {res.mensagem&&(!res.ok||fresca)&&<p role={res.ok?'status':'alert'} className="text-sm text-[#3B4656]">{res.mensagem}</p>}
      {res.linhas&&!fresca&&<p className="text-sm text-[#3B4656]">O CSV mudou. Gere uma nova prévia.</p>}
    </form>
    {res.linhas&&fresca&&<section className="rounded-[14px] border border-[#E7E1D2] bg-white p-4 sm:p-6">
      <h2 className="font-bold text-marinho">2. Revise as baixas sugeridas</h2>
      <ul className="mt-3 divide-y divide-slate-200">
        {res.linhas.map(l=><li key={JSON.stringify([l.canal,l.pedido,l.item])} className="grid gap-1 py-3 text-sm sm:grid-cols-[1fr_auto]">
          <div className="min-w-0 break-words"><p className="font-semibold text-marinho"><Nome>{l.sku}</Nome> · <Numero>{l.quantidade}</Numero> un.</p><p className="text-xs text-[#5B6472]">{l.canal} · Pedido <Nome>{l.pedido}</Nome> · Item <Nome>{l.item}</Nome></p></div>
          <div><p className={l.resultado==='BLOQUEADA'?'font-bold text-red-800':'font-bold text-marinho'}>{l.resultado}</p><p className="text-xs text-[#5B6472]">{l.detalhe}</p>{l.skuSugerido && <p className="text-xs font-semibold text-marinho">SKU interno sugerido: <Nome>{l.skuSugerido}</Nome></p>}</div>
        </li>)}
      </ul>
      {res.confirmavel&&res.csv&&<Confirmar key={res.csv} csv={res.csv}/>}
    </section>}
  </div>
}
