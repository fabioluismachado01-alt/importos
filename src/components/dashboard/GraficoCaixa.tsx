import type { projetarCaixa } from '@/lib/central/caixa-projecao'
import { fmtCentavos } from '@/lib/central/contas'
import { Valor, BarraPrivada } from '@/components/privacidade/Privacidade'

type Semana = ReturnType<typeof projetarCaixa>['semanas'][number]
const diaMes = (data: string) => data.slice(5).split('-').reverse().join('/')

export function GraficoCaixa({ semanas }: { semanas: Semana[] }) {
  const teto = semanas.flatMap(s => [s.pagar, s.receber]).reduce((a, b) => a > b ? a : b, BigInt(1))
  const barra = (valor: bigint) => Number(valor * BigInt(10000) / teto) / 100
  return <section aria-labelledby="caixa-semanal" className="space-y-3 rounded-2xl border border-[#E7E1D2] bg-white p-4 sm:p-5">
    <div>
      <h2 id="caixa-semanal" className="font-bold text-marinho">Entradas e saídas por período</h2>
      <p className="text-xs text-slate-600">Valores esperados, não liquidados. Os períodos começam hoje.</p>
    </div>
    <ul className="space-y-3">
      {semanas.map(s => <li key={s.inicio} className="grid gap-2 rounded-xl bg-[#F6F3EC] p-3 sm:grid-cols-[7rem_minmax(0,1fr)]">
        <p className="text-sm font-bold text-marinho">{diaMes(s.inicio)} a {diaMes(s.fim)}</p>
        <div className="min-w-0 space-y-2">
          {([{ nome: 'A receber', valor: s.receber, cor: 'bg-emerald-700' }, { nome: 'A pagar', valor: s.pagar, cor: 'bg-[#987021]' }]).map(d =>
            <div key={d.nome}>
              <div className="flex flex-wrap justify-between gap-x-3 text-xs text-slate-800"><span>{d.nome}</span><strong><Valor>{fmtCentavos(d.valor)}</Valor></strong></div>
              <div aria-hidden="true" className="mt-1 h-2 overflow-hidden rounded-full bg-white"><BarraPrivada className={'h-full rounded-full ' + d.cor} pct={barra(d.valor)} /></div>
            </div>)}
        </div>
      </li>)}
    </ul>
  </section>
}
