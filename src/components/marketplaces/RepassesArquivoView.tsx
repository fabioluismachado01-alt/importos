'use client'

import { useRef, useState } from 'react'
import { CruzarPedidosRepassesView } from './CruzarPedidosRepassesView'
import { LIMITE_CSV_PEDIDOS } from '@/lib/central/pedidos-arquivo'
import { lerRepassesArquivo, MODELO_REPASSES, type StatusRepasse } from '@/lib/central/repasses-arquivo'
import { Dinheiro } from '@/components/central/Numeros'
import { KpiCockpit, PainelCockpit, Selo, TabelaERP } from '@/components/central/ui'

const OPCOES = { TODOS:'Todos os pedidos', DIVERGENTE:'Valor divergente', PENDENTE:'Sem recebido informado', CONFERE:'Valores conferem' } as const
const CARTAO = 'min-w-0 rounded-[14px] border border-[#E7E1D2] bg-white p-4 sm:p-5'
const CAMPO = 'mt-1 block w-full min-w-0 rounded-lg border border-[#8A8270] bg-white px-3 py-2 text-base'
const TOM = { DIVERGENTE:'negativo', PENDENTE:'atencao', CONFERE:'positivo' } as const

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
      <p className="text-sm text-[#3B4656]">Use uma linha consolidada por canal e pedido, em reais e com vírgula decimal. Informe zero para débito ou crédito inexistente. Deixe “recebido” em branco se não tiver o valor; zero é um valor informado.</p>
      <p className="text-xs text-[#3B4656]">CSV UTF-8 separado por ponto e vírgula, até 500 pedidos e 100 KB. O arquivo fica no navegador. Não lê exportações nativas, não confirma crédito bancário e não lança títulos nem baixas.</p>
      <label className="block text-sm font-bold text-marinho">Arquivo CSV de repasses
        <input className={CAMPO} type="file" accept=".csv,text/csv" onChange={e=>void abrir(e.currentTarget.files?.[0])} />
      </label>
      {erro&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-900">{erro}</p>}
    </section>
    {t&&resultado&&<>
      <PainelCockpit aria-labelledby="resumo-repasses" rotulo="Resumo do arquivo" titulo={<span id="resumo-repasses" role="status" className="text-sm font-semibold text-[#DCE3EC]">
        <span className="num">{t.conferem}</span> conferem · <span className="num">{t.divergentes}</span> divergentes · <span className="num">{t.pendentes}</span> sem recebido</span>}>
        <dl className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-5">
          {([
            ['Previsto comparável',t.previstoComparavel,'normal'],['Recebido informado',t.recebidoInformado,'normal'],
            ['Diferença líquida',t.diferencaLiquida,t.diferencaLiquida<0?'negativo':'ouro'],['Desvios somados',t.divergenciaAbsoluta,'normal'],
            ['Previsto sem recebido',t.previstoPendente,'normal'],
          ] as const).map(([label,valor,tom])=><KpiCockpit key={label} rotulo={label} tom={tom} destaque={label==='Diferença líquida'}
            valor={(t.conferem+t.divergentes===0&&label!=='Previsto sem recebido')?'Sem comparação':<Dinheiro centavos={valor} animar={'repasses:'+label} />} />)}
        </dl>
      </PainelCockpit>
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
        {pedidos.length === 0&&<p className="text-sm text-[#3B4656]">Nenhum pedido corresponde a esse filtro.</p>}
        {pedidos.length>0&&<TabelaERP rotulo="Conferência por pedido" alturaMax="36rem">
          <thead><tr><th>Canal</th><th>Pedido</th><th>Situação</th><th className="n">Bruto</th><th className="n">Taxas</th><th className="n">Frete</th><th className="n">Estornos</th><th className="n">Outros débitos</th><th className="n">Créditos</th><th className="n">Previsto</th><th className="n">Recebido</th><th className="n">Diferença</th></tr></thead>
          <tbody>
            {pedidos.slice(0,limite).map(p=><tr key={p.canal+':'+p.pedido}>
              <td className="whitespace-nowrap">{p.canal.replaceAll('_',' ')}</td>
              <td className="num whitespace-nowrap">{p.pedido}</td>
              <td><Selo tom={TOM[p.status]}>{OPCOES[p.status]}</Selo></td>
              {([p.bruto,p.taxas,p.frete,p.estornos,p.outrosDebitos,p.creditos,p.previsto,p.recebido] as const).map((v,i)=><td key={i} className="n">{v===null?<span className="font-sans text-xs font-normal text-[#5B6472]">não informado</span>:<Dinheiro centavos={v} compacto="nunca" />}</td>)}
              <td className={'n '+(p.diferenca!==null&&p.diferenca<0?'text-[#B42318]':p.diferenca!==null&&p.diferenca>0?'text-[#1F7A4D]':'')}>{p.diferenca===null?'—':<Dinheiro centavos={p.diferenca} compacto="nunca" />}</td>
            </tr>)}
          </tbody>
          <tfoot><tr>
            <td colSpan={9}>Total dos <span className="num">{Math.min(limite,pedidos.length)}</span> pedidos exibidos</td>
            {(['previsto','recebido','diferenca'] as const).map(k=><td key={k} className="n"><Dinheiro centavos={pedidos.slice(0,limite).reduce((s,p)=>s+(p[k]??BigInt(0)),BigInt(0))} compacto="nunca" /></td>)}
          </tr></tfoot>
        </TabelaERP>}
        {pedidos.length>limite&&<button type="button" className="rounded-lg border border-[#8A8270] px-3 py-2 text-sm font-bold text-marinho" onClick={()=>setLimite(n=>n+30)}>Mostrar mais pedidos</button>}
      </section>
    </>}
  </div>
}
