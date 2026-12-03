'use client'

import { useRef, useState } from 'react'
import { lerPedidosArquivo, modeloCsvPedidos, LIMITE_CSV_PEDIDOS, type PedidoArquivo } from '@/lib/central/pedidos-arquivo'
import { cruzarPedidosRepasses } from '@/lib/central/pedidos-repasses-cruzamento'
import type { RepasseArquivo } from '@/lib/central/repasses-arquivo'

const N = 20
const rotulos = { PENDENTE:'Sem valor recebido informado', CONFERE:'Valor confere', DIVERGENTE:'Valor divergente' } as const

function ListaIDs({ linhas, titulo }:{linhas:{canal:string;pedido:string;info:string}[];titulo:string}) {
  const [quantidade,setQuantidade]=useState(N)
  return <details className="min-w-0 rounded-xl border border-slate-200 p-3">
    <summary className="cursor-pointer font-semibold text-marinho">{titulo}: {linhas.length}</summary>
    {linhas.length===0?<p className="mt-2 text-sm text-[#3B4656]">Nenhum neste grupo.</p>:
      <ul className="mt-2 divide-y divide-slate-200">{linhas.slice(0,quantidade).map(x=><li key={x.canal+':'+x.pedido} className="min-w-0 break-words py-2 text-sm">
        <span className="font-bold text-marinho">{x.canal.replaceAll('_',' ')} · {x.pedido}</span>
        <span className="block text-xs text-[#3B4656]">{x.info}</span>
      </li>)}</ul>}
    {linhas.length>quantidade&&<button type="button" className="mt-2 rounded-lg border border-[#8A8270] px-3 py-2 text-sm font-bold text-marinho" onClick={()=>setQuantidade(v=>v+N)}>Mostrar mais</button>}
  </details>
}

export function CruzarPedidosRepassesView({ hoje,repasses }:{hoje:string;repasses:readonly RepasseArquivo[]}) {
  const [pedidos,setPedidos]=useState<PedidoArquivo[]|null>(null)
  const [erro,setErro]=useState('')
  const sequencia=useRef(0)
  async function carregar(file?:File) {
    const atual=++sequencia.current
    setPedidos(null);setErro('')
    if(!file)return
    try {
      if(file.size>LIMITE_CSV_PEDIDOS)throw new RangeError('O CSV de pedidos precisa ter até 100 KB.')
      let texto:string
      try{texto=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())}
      catch{throw new RangeError('Salve o CSV de pedidos como UTF-8.')}
      const dados=lerPedidosArquivo(texto,hoje)
      if(atual===sequencia.current)setPedidos(dados.pedidos)
    }catch(e){if(atual===sequencia.current)setErro(e instanceof Error?e.message:'Não foi possível ler o CSV de pedidos.')}
  }
  const cruzamento=pedidos?cruzarPedidosRepasses(pedidos,repasses):null
  return <section aria-labelledby="cruzar-pedidos" className="min-w-0 space-y-3 rounded-[14px] border border-[#E7E1D2] bg-white p-4 sm:p-5">
    <h2 id="cruzar-pedidos" className="font-bold text-marinho">Cruzar com os pedidos</h2>
    <p className="text-sm text-[#3B4656]">Opcional. Carregue o modelo de pedidos da Central para comparar canal e número exatos, incluindo zeros à esquerda. Use arquivos de períodos comparáveis.</p>
    <a className="inline-block text-sm font-bold text-marinho underline" href={'data:text/csv;charset=utf-8,'+encodeURIComponent(modeloCsvPedidos)} download="modelo-pedidos-central.csv">Baixar modelo CSV de pedidos</a>
    <label className="block min-w-0 text-sm font-bold text-marinho">Arquivo CSV de pedidos para cruzar
      <input className="mt-1 block w-full min-w-0 rounded-lg border border-[#8A8270] bg-white px-3 py-2 text-base" type="file" accept=".csv,text/csv" onChange={e=>void carregar(e.currentTarget.files?.[0])} />
    </label>
    {erro&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-900">{erro}</p>}
    {cruzamento&&<>
      <p role="status" className="text-sm font-semibold text-marinho">Nos dois arquivos: {cruzamento.ambas.length} · Só em pedidos: {cruzamento.soPedidos.length} · Só em repasses: {cruzamento.soRepasses.length}</p>
      <p className="text-xs text-[#3B4656]">Pedido sem linha no arquivo de repasses não é necessariamente dinheiro em atraso. Confira período, cancelamentos e estornos. Nada é gravado ou baixado.</p>
      <div className="grid gap-2 lg:grid-cols-3">
        <ListaIDs titulo="Pedidos nos dois arquivos" linhas={cruzamento.ambas.map(({pedido:p,repasse:r})=>({...p,info:'Situação do pedido: '+p.status+' · '+rotulos[r.status]}))}/>
        <ListaIDs titulo="Só no arquivo de pedidos" linhas={cruzamento.soPedidos.map(p=>({...p,info:'Situação do pedido: '+p.status}))}/>
        <ListaIDs titulo="Só no arquivo de repasses" linhas={cruzamento.soRepasses.map(r=>({...r,info:rotulos[r.status]}))}/>
      </div>
    </>}
  </section>
}
