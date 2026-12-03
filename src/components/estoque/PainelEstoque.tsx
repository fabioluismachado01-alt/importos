import { AnimacaoBarras } from '@/components/central/AnimacaoBarras'
import { ArrowRight } from 'lucide-react'
import { Quantidade } from '@/components/central/Numeros'
import { BotaoLink, CabecalhoTela, Cartao, GradeKpi, KpiCockpit, PainelCockpit } from '@/components/central/ui'

export type DiaEstoque = { data: string; entrada: number; saida: number }
const formatar = new Intl.NumberFormat('pt-BR')
const dataBr = (d: string) => d.slice(5).split('-').reverse().join('/')

export function PainelEstoque({ dias, unidades, skus }: { dias: DiaEstoque[]; unidades: number; skus: number }) {
  const entradas = dias.reduce((s, d) => s + d.entrada, 0)
  const saidas = dias.reduce((s, d) => s + d.saida, 0)
  const max = Math.max(1, ...dias.flatMap(d => [d.entrada, d.saida]))
  return <div className="space-y-5">
    <CabecalhoTela area="Estoque" titulo="Movimentações e inventário"
      descricao="Unidades, lotes e custo PEPS do estoque próprio. Os registros aqui não alteram o estoque dos canais."
      acoes={<>
        <BotaoLink href="/estoque/mercado-livre" variante="primario">Baixas do Mercado Livre <ArrowRight size={16} aria-hidden="true" /></BotaoLink>
        <BotaoLink href="/estoque/vendas">Baixar vendas por CSV</BotaoLink>
        <BotaoLink href="/estoque/inventario">Conferir contagem física</BotaoLink>
      </>} />
    <PainelCockpit aria-label="Resumo do estoque">
      <GradeKpi>
        <KpiCockpit rotulo="Unidades em estoque" destaque tom="ouro" valor={<Quantidade valor={unidades} animar="estoque:unidades" />} detalhe="Saldo atual registrado" />
        <KpiCockpit rotulo="SKUs com saldo" valor={<Quantidade valor={skus} animar="estoque:skus" />} detalhe="Produtos com unidades" />
        <KpiCockpit rotulo="Entradas · 7 dias" tom="positivo" valor={<Quantidade valor={entradas} animar="estoque:entradas" />} detalhe="Unidades" />
        <KpiCockpit rotulo="Saídas · 7 dias" tom="negativo" valor={<Quantidade valor={saidas} animar="estoque:saidas" />} detalhe="Unidades" />
      </GradeKpi>
    </PainelCockpit>
    <Cartao titulo="Movimentação dos últimos 7 dias" descricao="Unidades registradas, incluindo ajustes de inventário."
      acoes={<p className="flex gap-3 text-xs font-semibold text-[#3B4656]">
        <span className="flex items-center gap-1.5"><i aria-hidden="true" className="size-2.5 rounded-sm bg-[#C9A227]" />Entradas</span>
        <span className="flex items-center gap-1.5"><i aria-hidden="true" className="size-2.5 rounded-sm bg-[#0B1F3A]" />Saídas</span>
      </p>}>
      {entradas + saidas === 0 ? <p className="rounded-[12px] bg-[#F6F3EC] p-3 text-center text-sm text-[#3B4656]">Nenhuma movimentação nos últimos 7 dias. Registre uma entrada abaixo.</p> :
        <AnimacaoBarras idAnimacao="estoque">
        <ul className="grid grid-cols-7 gap-1 rounded-[12px] bg-[#FBFAF6] px-2 py-3 sm:gap-3 sm:px-4">
          {dias.map((d, i) => <li key={d.data} className="min-w-0" aria-label={dataBr(d.data) + ': ' + formatar.format(d.entrada) + ' entradas e ' + formatar.format(d.saida) + ' saídas'}>
            <div className="flex h-24 items-end justify-center gap-1 border-b border-[#E7E1D2]">
              <div aria-hidden="true" className="ci-cresce-y w-2.5 rounded-t bg-[#C9A227] sm:w-4" style={{ height: (d.entrada / max * 100) + '%', ['--i' as string]: i * 2 }} />
              <div aria-hidden="true" className="ci-cresce-y w-2.5 rounded-t bg-[#0B1F3A] sm:w-4" style={{ height: (d.saida / max * 100) + '%', ['--i' as string]: i * 2 + 1 }} />
            </div>
            <p className="num mt-1 text-center text-[11px] font-semibold text-[#3B4656]">{dataBr(d.data)}</p>
          </li>)}
        </ul>
        </AnimacaoBarras>}
    </Cartao>
  </div>
}
