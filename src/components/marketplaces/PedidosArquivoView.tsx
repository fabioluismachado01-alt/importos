'use client'
import { useRef,useState } from 'react'
import { CAMPOS_PEDIDOS_ARQUIVO,CANAIS_PEDIDOS_ARQUIVO,lerCabecalhosPedidos,lerPedidosArquivo,LIMITE_CSV_PEDIDOS,modeloCsvPedidos,type CampoPedidoArquivo,type CanalPedidoArquivo,type SeparadorPedidoArquivo,type PedidoArquivo } from '@/lib/central/pedidos-arquivo'
import { conferirItensPedidoNota } from '@/lib/central/pedidos-nota-conferencia'
import { lerNfeSaidaXml } from '@/lib/central/nfe-saida'
import { decodificarXmlNfe,LIMITE_PREVIA_NFE,type PreviaNfeEntrada } from '@/lib/central/nfe-entrada'

const card='min-w-0 rounded-[14px] border border-[#E7E1D2] bg-white p-4 sm:p-6 space-y-3'
const campo='mt-1 block w-full min-w-0 rounded-lg border border-[#8A8270] px-3 py-2 text-base'
const chave=(p:PedidoArquivo)=>p.canal+':'+p.pedido
const rotulosCampos:Record<CampoPedidoArquivo,string>={canal:'Canal',pedido:'Número do pedido',item:'ID da linha',sku:'SKU interno',quantidade:'Quantidade',logistica:'Logística',status:'Status',data:'Data'}
const rotulosCanais:Record<CanalPedidoArquivo,string>={MERCADO_LIVRE:'Mercado Livre',SHOPEE:'Shopee',AMAZON:'Amazon',MAGALU:'Magalu',TIKTOK:'TikTok',CASAS_BAHIA:'Casas Bahia'}
export function PedidosArquivoView({hoje}:{hoje:string}){
 const [r,setR]=useState<ReturnType<typeof lerPedidosArquivo>|null>(null)
 const [erro,setErro]=useState('')
 const [modo,setModo]=useState<'modelo'|'mapear'>('modelo')
 const [arquivo,setArquivo]=useState('')
 const [separador,setSeparador]=useState<SeparadorPedidoArquivo>(';')
 const [cabecalhos,setCabecalhos]=useState<string[]>([])
 const [colunas,setColunas]=useState<Partial<Record<CampoPedidoArquivo,number>>>({})
 const [canalFixo,setCanalFixo]=useState<CanalPedidoArquivo|''>('')
 const configuracao=useRef<{modo:typeof modo;separador:SeparadorPedidoArquivo}>({modo:'modelo',separador:';'})
 const [id,setId]=useState('')
 const [nota,setNota]=useState<PreviaNfeEntrada|null>(null)
 const [erroXml,setErroXml]=useState('')
 const csvSeq=useRef(0),xmlSeq=useRef(0)
 const pedido=r?.pedidos.find(p=>chave(p)===id)
 const pontos=pedido&&nota?conferirItensPedidoNota(pedido,nota):null
 function limparPrevia(){
  setR(null);setErro('');setId('');setNota(null);setErroXml('');++xmlSeq.current
 }
 function preparar(texto:string,tipo:typeof modo,sep:SeparadorPedidoArquivo){
  setCabecalhos([]);setColunas({})
  if(!texto)return
  try{
   if(tipo==='modelo')setR(lerPedidosArquivo(texto,hoje))
   else setCabecalhos(lerCabecalhosPedidos(texto,sep))
  }catch(e){setErro(e instanceof Error?e.message:'Não foi possível ler o CSV.')}
 }
 async function importar(f?:File){
  const seq=++csvSeq.current
  limparPrevia();setArquivo('');setCabecalhos([]);setColunas({});setCanalFixo('')
  if(!f)return
  try{
   if(f.size>LIMITE_CSV_PEDIDOS)throw new RangeError('Use um CSV de até 100 KB.')
   let texto:string
   try{texto=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())}
   catch{throw new RangeError('Salve o CSV como UTF-8 e tente novamente.')}
   if(!texto.trim())throw new RangeError('O CSV está vazio.')
   if(seq===csvSeq.current){setArquivo(texto);preparar(texto,configuracao.current.modo,configuracao.current.separador)}
  }catch(e){if(seq===csvSeq.current)setErro(e instanceof Error?e.message:'Não foi possível ler o CSV.')}
 }
 function trocarModo(tipo:typeof modo){
  if(tipo===modo)return
  configuracao.current.modo=tipo
  limparPrevia();setModo(tipo);preparar(arquivo,tipo,separador)
 }
 function trocarSeparador(sep:SeparadorPedidoArquivo){
  if(sep===separador)return
  configuracao.current.separador=sep
  limparPrevia();setSeparador(sep);preparar(arquivo,modo,sep)
 }
 function aplicarMapa(){
  limparPrevia()
  try{setR(lerPedidosArquivo(arquivo,hoje,{separador,colunas,canalFixo:canalFixo||undefined}))}
  catch(e){setErro(e instanceof Error?e.message:'Não foi possível aplicar o mapeamento.')}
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
   <fieldset className="grid gap-2 text-sm sm:grid-cols-2">
    <legend className="mb-1 font-bold text-marinho">Formato do arquivo</legend>
    <label className="flex items-center gap-2 rounded-lg border border-[#8A8270] px-3 py-2"><input type="radio" name="modo-csv" checked={modo==='modelo'} onChange={()=>trocarModo('modelo')}/> Modelo da Central</label>
    <label className="flex items-center gap-2 rounded-lg border border-[#8A8270] px-3 py-2"><input type="radio" name="modo-csv" checked={modo==='mapear'} onChange={()=>trocarModo('mapear')}/> Mapear cabeçalhos</label>
   </fieldset>
   {modo==='mapear'&&<label className="block min-w-0 text-sm font-semibold text-marinho">Separador do CSV<select className={campo} value={separador} onChange={e=>trocarSeparador(e.target.value as SeparadorPedidoArquivo)}><option value=";">Ponto e vírgula (;)</option><option value=",">Vírgula (,)</option></select></label>}
   <label className="block text-sm font-bold text-marinho">Arquivo CSV de pedidos<input className={campo} type="file" accept=".csv,text/csv" onChange={e=>void importar(e.currentTarget.files?.[0])}/></label>
   <p className="text-xs text-[#3B4656]">CSV UTF-8, até 500 itens. Preserve pedido, ID da linha e SKU como texto. Não lemos diretamente os formatos nativos dos marketplaces.</p>
   {modo==='mapear'&&cabecalhos.length>0&&<form className="space-y-3 rounded-xl bg-[#F6F3EC] p-3 sm:p-4" onSubmit={e=>{e.preventDefault();aplicarMapa()}}>
    <h2 className="font-bold text-marinho">Escolha as colunas de origem</h2>
    <p className="text-xs text-[#3B4656]">Só os nomes e a ordem das colunas podem variar. Use data AAAA-MM-DD, quantidade inteira, logística PROPRIO ou FULL, e status PAGO, ENVIADO, ENTREGUE, PENDENTE, CANCELADO, DEVOLVIDO ou ESTORNADO.</p>
    <label className="block min-w-0 text-sm font-semibold text-marinho">Marketplace fixo (opcional)
     <select className={campo+' bg-white'} value={canalFixo} onChange={e=>{limparPrevia();setCanalFixo(e.target.value as CanalPedidoArquivo|'');setColunas(m=>({...m,canal:undefined}))}}>
      <option value="">Ler da coluna Canal</option>
      {CANAIS_PEDIDOS_ARQUIVO.map(c=><option key={c} value={c}>{rotulosCanais[c]}</option>)}
     </select>
    </label>
    <div className="grid gap-2 sm:grid-cols-2">
     {CAMPOS_PEDIDOS_ARQUIVO.filter(c=>c!=='canal'||!canalFixo).map(c=><label key={c} className="block min-w-0 text-sm font-semibold text-marinho">Coluna: {rotulosCampos[c]}
      <select aria-label={'Coluna: '+rotulosCampos[c]} className={campo+' bg-white'} value={colunas[c]??''} onChange={e=>{limparPrevia();const v=e.target.value;setColunas(m=>({...m,[c]:v===''?undefined:Number(v)}))}}>
       <option value="">Selecione um cabeçalho</option>
       {cabecalhos.map((nome,i)=><option key={i} value={i}>{nome}</option>)}
      </select>
     </label>)}
    </div>
    <button type="submit" className="rounded-[10px] bg-marinho px-4 py-2.5 text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marinho">Aplicar mapeamento</button>
   </form>}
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
    <p className="text-sm text-[#3B4656]">{pedido.status} · {pedido.logistica} · {pedido.data.split('-').reverse().join('/')}</p>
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
