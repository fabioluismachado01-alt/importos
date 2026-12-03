'use client'

import { useRef, useState } from 'react'
import { CruzarPedidosRepassesView } from './CruzarPedidosRepassesView'
import { fmtCentavos } from '@/lib/central/contas'
import { LIMITE_CSV_PEDIDOS } from '@/lib/central/pedidos-arquivo'
import { lerRepassesArquivo, MODELO_REPASSES, type StatusRepasse } from '@/lib/central/repasses-arquivo'
import { Valor } from '@/components/privacidade/Privacidade'

const OPCOES = { TODOS:'Todos os pedidos', DIVERGENTE:'Valor divergente', PENDENTE:'Sem recebido informado', CONFERE:'Valores conferem' } as const
const CARTAO = 'min-w-0 rounded-2xl border border-[#E7E1D2] bg-white p-4 sm:p-5'
const CAMPO = 'mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base'
const SINAL = { DIVERGENTE:'bg-red-50 text-red-900', PENDENTE:'bg-amber-50 text-amber-950', CONFERE:'bg-emerald-50 text-emerald-900' } as const

export function RepassesArquivoView({hoje}:{hoje:string}) {
  const [resultado, setResultado] = useState<ReturnType<typeof lerRepassesArquivo>|null>(null)
  const [erro, setErro] = useState('')
  const [filtro, setFiltro] = useState<'TODOS'|StatusRepasse>('TODOS')
  const [termo, setTermo] = useState('')
  const [limite, setLimite] = useState(30)
  const seq = useRef(0)
  async function abrir(file?:File) {
    const atual = ++seq.current
    setResultado(null); setErro(''); setFiltro('TODOS'); setTermo(''); setLimite(30)
    if (!file) return
    try {
      if (file.size > LIMITE_CSV_PEDIDOS) throw new RangeError('Use um CSV de até 100 KB.')
      let texto: string
      try { texto = new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()) }
      catch { throw new RangeError('Salve o arquivo CSV como UTF-8.') }
      const preview = lerRepassesArquivo(texto)
      if (atual === seq.current) setResultado(preview)
    } catch (e) { if (atual === seq.current) setErro(e instanceof Error ? e.message : 'O arquivo não pôde ser lido.') }
  }
  const pedidos = resultado?.pedidos.filter(p => (filtro === 'TODOS' || p.status === filtro) &&
    (p.pedido.toLowerCase().includes(termo.trim().toLowerCase()) || p.canal.toLowerCase().replaceAll('_',' ').includes(termo.trim().toLowerCase()))) ?? []
  const t = resultado?.totais
  return <div className="space-y-4">
    <section className={CARTAO+' space-y-3'}>
      <a className="inline-block text-sm font-bold text-marinho underline" href={'data:text/csv;charset=utf-8,'+encodeURIComponent(MODELO_REPASSES)} download="modelo-repasses-central.csv">Baixar modelo CSV com exemplos</a>
      <p className="text-sm text-slate-700">Use uma linha consolidada por canal e pedido, em reais e com vírgula decimal. Informe zero para débito ou crédito inexistente. Deixe “recebido” em branco se não tiver o valor; zero é um valor informado.</p>
      <p className="text-xs text-slate-700">CSV UTF-8 separado por ponto e vírgula, até 500 pedidos e 100 KB. O arquivo fica no navegador. Não lê exportações nativas, não confirma crédito bancário e não lança títulos nem baixas.</p>
      <label className="block text-sm font-bold text-marinho">Arquivo CSV de repasses
        <input className={CAMPO} type="file" accept=".csv,text/csv" onChange={e=>void abrir(e.currentTarget.files?.[0])} />
      </label>
      {erro&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-900">{erro}</p>}
    </section>
    {t&&resultado&&<>
      <section className={CARTAO+' space-y-3'} aria-labelledby="resumo-repasses">
        <h2 id="resumo-repasses" className="font-bold text-marinho">Resumo do arquivo</h2>
        <p role="status" className="text-sm text-slate-700">Conferem: {t.conferem} · Divergentes: {t.divergentes} · Sem recebido informado: {t.pendentes}</p>
        <dl className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {([
            ['Previsto nos pedidos comparáveis',t.previstoComparavel],['Recebido informado',t.recebidoInformado],
            ['Diferença líquida (recebido − previsto)',t.diferencaLiquida],['Total de desvios, sem compensar',t.divergenciaAbsoluta],
            ['Previsto sem recebido informado',t.previstoPendente],
          ] as const).map(([label,valor])=><div className="min-w-0 rounded-xl bg-[#F6F3EC] p-3" key={label}>
            <dt className="text-xs font-semibold text-slate-700">{label}</dt>
            <dd className="break-words text-lg font-bold text-marinho">{(t.conferem+t.divergentes===0&&label!=='Previsto sem recebido informado')?'Não há comparação':<Valor>{fmtCentavos(valor)}</Valor>}</dd>
          </div>)}
        </dl>
      </section>
      <CruzarPedidosRepassesView hoje={hoje} repasses={resultado.pedidos} />
      <section className={CARTAO+' space-y-3'} aria-labelledby="pedidos-repasses">
        <h2 id="pedidos-repasses" className="font-bold text-marinho">Conferência por pedido</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="block text-sm font-semibold text-marinho">Buscar pedido ou canal
            <input className={CAMPO} type="search" maxLength={80} value={termo} onChange={e=>{setTermo(e.target.value);setLimite(30)}} />
          </label>
          <label className="block text-sm font-semibold text-marinho">Exibir
            <select className={CAMPO} value={filtro} onChange={e=>{setFiltro(e.target.value as typeof filtro);setLimite(30)}}>
              {Object.entries(OPCOES).map(([k,v])=><option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        </div>
        {pedidos.length === 0&&<p className="text-sm text-slate-700">Nenhum pedido corresponde a esse filtro.</p>}
        <ul className="space-y-2">
          {pedidos.slice(0,limite).map(p=><li key={p.canal+':'+p.pedido}>
            <details className="rounded-xl border border-slate-200 p-3">
              <summary className="cursor-pointer break-words text-sm font-bold text-marinho">
                {p.canal.replaceAll('_',' ')} · {p.pedido}
                <span className={'ml-2 inline-block rounded-lg px-2 py-1 text-xs '+SINAL[p.status]}>{OPCOES[p.status]}</span>
              </summary>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
                {([
                  ['Bruto',p.bruto],['Taxas',p.taxas],['Frete',p.frete],['Estornos',p.estornos],['Outros débitos',p.outrosDebitos],['Créditos',p.creditos],
                  ['Líquido previsto',p.previsto],['Recebido informado',p.recebido],['Diferença',p.diferenca],
                ] as const).map(([label,valor])=><div className="min-w-0" key={label}><dt className="text-slate-600">{label}</dt>
                  <dd className="break-words font-semibold">{valor===null?'Não informado':<Valor>{fmtCentavos(valor)}</Valor>}</dd></div>)}
              </dl>
            </details>
          </li>)}
        </ul>
        {pedidos.length>limite&&<button type="button" className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold text-marinho" onClick={()=>setLimite(n=>n+30)}>Mostrar mais pedidos</button>}
      </section>
    </>}
  </div>
}
