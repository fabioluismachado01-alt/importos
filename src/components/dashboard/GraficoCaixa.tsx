import { AnimacaoBarras } from '@/components/central/AnimacaoBarras'
import type { projetarCaixa } from '@/lib/central/caixa-projecao'
import { BarraPrivada } from '@/components/privacidade/Privacidade'
import { Dinheiro } from '@/components/central/Numeros'
import { Cartao } from '@/components/central/ui'

type Semana = ReturnType<typeof projetarCaixa>['semanas'][number]
const diaMes = (data: string) => data.slice(5).split('-').reverse().join('/')

/**
 * A receber x a pagar por semana (barras horizontais). Cor só para entrada (positivo)
 * e saída (negativo). No modo privacidade as barras ficam achatadas e listradas.
 */
export function GraficoCaixa({ semanas }: { semanas: Semana[] }) {
  const teto = semanas.flatMap(s => [s.pagar, s.receber]).reduce((a, b) => a > b ? a : b, BigInt(1))
  const pct = (valor: bigint) => Number(valor * BigInt(10000) / teto) / 100
  return (
    <Cartao titulo="A receber e a pagar por semana" descricao="Valores esperados, não liquidados. A 1ª semana começa hoje e inclui as atrasadas."
      acoes={<p className="flex gap-3 text-xs font-semibold text-[#3B4656]">
        <span className="flex items-center gap-1.5"><i aria-hidden="true" className="size-2.5 rounded-sm bg-[#1F7A4D]" />A receber</span>
        <span className="flex items-center gap-1.5"><i aria-hidden="true" className="size-2.5 rounded-sm bg-[#B42318]" />A pagar</span>
      </p>}>
      <AnimacaoBarras idAnimacao="caixa">
      <ul className="divide-y divide-[#EFE9DA]">
        {semanas.map((s, i) => (
          <li key={s.inicio} className="grid gap-2 py-3 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:items-center">
            <p className="num text-sm font-semibold text-[#0B1F3A]">{diaMes(s.inicio)} a {diaMes(s.fim)}</p>
            <div className="min-w-0 space-y-1.5">
              {[{ nome: 'A receber', valor: s.receber, cor: 'bg-[#1F7A4D]', k: 0 }, { nome: 'A pagar', valor: s.pagar, cor: 'bg-[#B42318]', k: 1 }].map(d => (
                <div key={d.nome} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                  <div className="h-2.5 overflow-hidden rounded-full bg-[#F1ECE0]" aria-hidden="true">
                    <BarraPrivada pct={pct(d.valor)} className={'ci-cresce-x h-full rounded-full ' + d.cor} style={{ ['--i' as string]: i * 2 + d.k }} />
                  </div>
                  <p className="min-w-[7.5rem] text-right text-xs text-[#3B4656]">
                    <span className="sr-only">{d.nome}: </span><Dinheiro centavos={String(d.valor)} compacto="nunca" className="font-semibold text-[#14202E]" />
                  </p>
                </div>
              ))}
            </div>
          </li>
        ))}
      </ul>
      </AnimacaoBarras>
    </Cartao>
  )
}
