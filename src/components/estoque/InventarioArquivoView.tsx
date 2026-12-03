'use client'

import { useRef, useState } from 'react'
import { compararInventario, INVENTARIO_CONTAGEM_EXEMPLO, INVENTARIO_SALDO_EXEMPLO, lerInventarioArquivo, LIMITE_CSV_INVENTARIO, type LinhaInventario, type StatusInventario } from '@/lib/central/inventario-arquivo'

const rotulos:Record<StatusInventario,string>={CONFERE:'Confere',FALTA:'Falta',SOBRA:'Sobra',SO_SALDO:'Só no saldo',SO_CONTAGEM:'Só na contagem'}
const input='mt-1 block w-full min-w-0 rounded-lg border border-[#8A8270] bg-white px-3 py-2 text-base'
const card='min-w-0 rounded-[14px] border border-[#E7E1D2] bg-white p-4 sm:p-5'
const unidades=(n:number|null)=>n===null?'Sem linha':n.toLocaleString('pt-BR')
const exemplo=(t:string)=>'data:text/csv;charset=utf-8,'+encodeURIComponent(t)
type Origem='saldo'|'contagem'

export function InventarioArquivoView() {
  const [arquivos,setArquivos]=useState<Record<Origem,LinhaInventario[]|null>>({saldo:null,contagem:null})
  const [erros,setErros]=useState<Record<Origem,string>>({saldo:'',contagem:''})
  const [local,setLocal]=useState('')
  const [filtro,setFiltro]=useState('PENDENCIAS')
  const [limite,setLimite]=useState(25)
  const seq=useRef({saldo:0,contagem:0})
  async function carregar(origem:Origem,f?:File){
    const atual=++seq.current[origem]
    setArquivos(v=>({...v,[origem]:null}));setErros(v=>({...v,[origem]:''}));setLocal('');setFiltro('PENDENCIAS');setLimite(25)
    if(!f)return
    try{
      if(f.size>LIMITE_CSV_INVENTARIO)throw new RangeError('Use um CSV de até 100 KB.')
      let texto:string
      try{texto=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())}
      catch{throw new RangeError('Salve este arquivo como UTF-8.')}
      const linhas=lerInventarioArquivo(texto)
      if(atual===seq.current[origem])setArquivos(v=>({...v,[origem]:linhas}))
    }catch(e){if(atual===seq.current[origem])setErros(v=>({...v,[origem]:e instanceof Error?e.message:'Não foi possível ler o CSV.'}))}
  }
  const r=arquivos.saldo&&arquivos.contagem?compararInventario(arquivos.saldo,arquivos.contagem):null
  const locais=r?[...new Set(r.linhas.map(l=>l.local))]:[]
  const visiveis=r?.linhas.filter(l=>(!local||l.local===local)&&(filtro==='TODOS'||(filtro==='PENDENCIAS'?l.status!=='CONFERE':l.status===filtro)))??[]
  return <div className="space-y-4">
    <section className={card+' space-y-3'}>
      <h2 className="font-bold text-marinho">Arquivos para comparar</h2>
      <p className="text-sm text-[#3B4656]">Use o mesmo recorte de data e a mesma grafia de local e SKU nos dois CSVs. Separe, por exemplo, próprio e Full. Preserve zeros à esquerda e use uma linha consolidada por SKU em cada local.</p>
      <p className="text-xs text-[#3B4656]">Até 500 linhas e 100 KB por arquivo, em UTF-8. A quantidade deve ser inteira. Use 0 para um zero confirmado. Uma linha ausente não vale zero. Os arquivos ficam no navegador.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {([
          ['saldo','Saldo de referência',INVENTARIO_SALDO_EXEMPLO],
          ['contagem','Contagem física',INVENTARIO_CONTAGEM_EXEMPLO],
        ] as const).map(([origem,nome,modelo])=><div key={origem} className="min-w-0 space-y-2 rounded-xl bg-[#F6F3EC] p-3">
          <label className="block min-w-0 text-sm font-semibold text-marinho">{nome}<input className={input} type="file" accept=".csv,text/csv" onChange={e=>void carregar(origem,e.currentTarget.files?.[0])}/></label>
          <a className="inline-block text-xs font-bold text-marinho underline" href={exemplo(modelo)} download={origem+'-inventario-exemplo.csv'}>Baixar exemplo de {nome.toLowerCase()}</a>
          {erros[origem]&&<p role="alert" className="text-sm text-red-900">{erros[origem]}</p>}
          {arquivos[origem]&&<p className="text-xs text-[#3B4656]">{arquivos[origem]?.length} linhas lidas.</p>}
        </div>)}
      </div>
    </section>
    {r&&<section className={card+' space-y-3'} aria-labelledby="resumo-inventario">
      <h2 id="resumo-inventario" className="font-bold text-marinho">Conferência por SKU e local</h2>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {Object.entries(rotulos).map(([k,nome])=><div className="min-w-0 rounded-lg bg-[#F6F3EC] p-3" key={k}><dt className="text-xs font-semibold text-[#3B4656]">{nome}</dt><dd className="text-xl font-bold text-marinho">{r.totais[k as StatusInventario]}</dd></div>)}
      </dl>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="text-sm font-semibold text-marinho">Exibir no inventário<select className={input} value={filtro} onChange={e=>{setFiltro(e.target.value);setLimite(25)}}>
          <option value="PENDENCIAS">Pendências e diferenças</option><option value="TODOS">Todos</option>
          {Object.entries(rotulos).map(([k,nome])=><option value={k} key={k}>{nome}</option>)}
        </select></label>
        <label className="text-sm font-semibold text-marinho">Filtrar por local<select className={input} value={local} onChange={e=>{setLocal(e.target.value);setLimite(25)}}>
          <option value="">Todos os locais</option>{locais.map(l=><option key={l}>{l}</option>)}
        </select></label>
      </div>
      {visiveis.length===0?<p role="status" className="text-sm text-[#3B4656]">Nenhum SKU nesse filtro.</p>:
        <ul className="grid gap-2 lg:grid-cols-2" aria-label="Resultados do inventário">
          {visiveis.slice(0,limite).map(l=><li className="min-w-0 rounded-xl border border-slate-200 p-3" key={JSON.stringify([l.local,l.sku])}>
            <p className="break-words text-sm font-bold text-marinho">{l.local} · SKU {l.sku}</p>
            <p className={'text-xs font-semibold '+(l.status==='CONFERE'?'text-emerald-900':'text-amber-950')}>{rotulos[l.status]}</p>
            <dl className="mt-2 grid grid-cols-3 gap-1 text-xs">
              {([['Referência',l.esperado],['Contagem',l.contado],['Diferença',l.diferenca]] as const).map(([nome,n])=><div key={nome} className="min-w-0"><dt className="text-[#5B6472]">{nome}</dt><dd className="break-words font-semibold">{nome==='Diferença'&&n===null?'Não calculada':unidades(n)}</dd></div>)}
            </dl>
          </li>)}
        </ul>}
      {visiveis.length>limite&&<button type="button" className="rounded-lg border border-[#8A8270] px-3 py-2 text-sm font-bold text-marinho" onClick={()=>setLimite(n=>n+25)}>Mostrar mais itens</button>}
    </section>}
  </div>
}
