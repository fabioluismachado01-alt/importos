'use client'
import { useRef,useState } from 'react'
import { lerPedidosArquivo,LIMITE_CSV_PEDIDOS,modeloCsvPedidos,type PedidoArquivo } from '@/lib/central/pedidos-arquivo'
import { conferirItensPedidoNota } from '@/lib/central/pedidos-nota-conferencia'
import { lerNfeSaidaXml } from '@/lib/central/nfe-saida'
import { decodificarXmlNfe,LIMITE_PREVIA_NFE,type PreviaNfeEntrada } from '@/lib/central/nfe-entrada'

const card='min-w-0 rounded-2xl border border-[#E7E1D2] bg-white p-4 sm:p-6 space-y-3'
const campo='mt-1 block w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-base'
const chave=(p:PedidoArquivo)=>p.canal+':'+p.pedido
export function PedidosArquivoView({hoje}:{hoje:string}){
 const [r,setR]=useState<ReturnType<typeof lerPedidosArquivo>|null>(null)
 const [erro,setErro]=useState('')
 const [id,setId]=useState('')
 const [nota,setNota]=useState<PreviaNfeEntrada|null>(null)
 const [erroXml,setErroXml]=useState('')
 const csvSeq=useRef(0),xmlSeq=useRef(0)
 const pedido=r?.pedidos.find(p=>chave(p)===id)
 const pontos=pedido&&nota?conferirItensPedidoNota(pedido,nota):null
 async function importar(f?:File){
  const s=++csvSeq.current
  setR(null);setErro('');setId('');setNota(null);setErroXml('');++xmlSeq.current
  if(!f)return
  try{
   if(f.size>LIMITE_CSV_PEDIDOS)throw new RangeError('Use um CSV de até 100 KB.')
   let texto:string
   try{texto=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())}
   catch{throw new RangeError('Salve o CSV como UTF-8 e tente novamente.')}
   const dados=lerPedidosArquivo(texto,hoje)
   if(s===csvSeq.current)setR(dados)
  }catch(e){if(s===csvSeq.current)setErro(e instanceof Error?e.message:'Não foi possível ler o CSV.')}
 }
 async function abrirNota(f?:File){
  const s=++xmlSeq.current
  setNota(null);setErroXml('')
  if(!f)return
  try{
   if(f.size>LIMITE_PREVIA_NFE)throw new RangeError('Use um XML de até 1 MB.')
   const n=lerNfeSaidaXml(decodificarXmlNfe(await f.arrayBuffer()))
   if(s===xmlSeq.current)setNota(n)
  }catch(e){if(s===xmlSeq.current)setErroXml(e instanceof Error?e.message:'Não foi possível ler o XML.')}
 }
 return <div className="space-y-4">
  <section className={card}>
   <a className="inline-block text-sm font-bold text-marinho underline" href={'data:text/csv;charset=utf-8,'+encodeURIComponent(modeloCsvPedidos)} download="modelo-pedidos-central.csv">Baixar modelo CSV da Central</a>
   <label className="block text-sm font-bold text-marinho">Arquivo CSV de pedidos<input className={campo} type="file" accept=".csv,text/csv" onChange={e=>void importar(e.currentTarget.files?.[0])}/></label>
   <p className="text-xs text-slate-700">UTF-8, ponto e vírgula, até 500 itens. Use o modelo da Central: não é a exportação nativa dos marketplaces. Preserve pedido e SKU como texto.</p>
   {erro&&<p className="rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">{erro}</p>}
   {r&&<p className="rounded-lg bg-[#F6F3EC] p-3 text-sm font-bold text-marinho" role="status">{r.pedidos.length} {r.pedidos.length===1?'pedido':'pedidos'} · {r.quantidadeItens} {r.quantidadeItens===1?'item':'itens'} · {r.quantidadeUnidades} {r.quantidadeUnidades===1?'unidade':'unidades'}</p>}
  </section>
  {r&&<section className={card}>
   <h2 className="font-bold text-marinho">Conferir um pedido</h2>
   <div className="grid gap-3 sm:grid-cols-2">
    <label className="block min-w-0 text-sm font-semibold" htmlFor="pedido-arquivo-selecao">Pedido do arquivo
     <select id="pedido-arquivo-selecao" aria-label="Pedido do arquivo" className={campo} value={id} onChange={e=>{setId(e.target.value);setNota(null);setErroXml('');++xmlSeq.current}}>
      <option value="">Selecione um pedido</option>
      {r.pedidos.map(p=><option key={chave(p)} value={chave(p)}>{p.canal.replaceAll('_',' ')} · {p.pedido}</option>)}
     </select>
    </label>
    {pedido&&<label key={id} className="block min-w-0 text-sm font-semibold">XML de saída para comparar<input type="file" accept=".xml,text/xml,application/xml" className={campo} onChange={e=>void abrirNota(e.currentTarget.files?.[0])}/></label>}
   </div>
   {pedido&&<>
    <p className="text-sm text-slate-700">{pedido.status} · {pedido.logistica} · {pedido.data.split('-').reverse().join('/')}</p>
    <ul aria-label="Itens do pedido" className="divide-y divide-slate-200">{pedido.itens.map(i=><li key={i.item} className="break-words py-2 text-sm">Item {i.item} · SKU {i.sku} · {i.quantidade} un.</li>)}</ul>
   </>}
   {erroXml&&<p className="rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">{erroXml}</p>}
   {nota&&pontos&&<div className="rounded-xl bg-[#F6F3EC] p-3 text-sm" role="status">
    <p className="font-bold text-marinho">{pontos.length?'Há pontos a conferir':'Número do pedido, códigos e quantidades conferem'}</p>
    <p className="mt-1 text-xs">NF-e {Number(nota.numero)}. A conferência não confirma o emitente, a situação da nota nem um vínculo no marketplace.</p>
    {pontos.length>0&&<ul className="mt-2 list-disc space-y-1 pl-5">{pontos.map((p,i)=><li key={i} className="break-words">{p}</li>)}</ul>}
   </div>}
  </section>}
 </div>
}
