import { getAuthContext } from '@/lib/auth'
import { alertaTabelaFinanceira } from '@/lib/central/contas'
import { carregarProjecaoCaixa } from '@/lib/central/caixa-projecao-server'
import { GraficoCaixa } from '@/components/dashboard/GraficoCaixa'
import { Dinheiro } from '@/components/central/Numeros'
import { Aviso, BotaoLink, CabecalhoTela, Cartao, GradeKpi, KpiCockpit, PainelCockpit, TabelaERP } from '@/components/central/ui'

export const metadata = { title: 'Caixa de 30 dias | Central do Importador' }

const dataCurta = (data: string) => data.slice(5).split('-').reverse().join('/')
const ZERO = BigInt(0)

export default async function ProjecaoPage() {
  const { workspaceId } = await getAuthContext()
  const p = await carregarProjecaoCaixa(workspaceId).catch(e => {
    if (alertaTabelaFinanceira(e)) return null
    throw e
  })
  const periodo = p ? `${dataCurta(p.serie[0].dia)} a ${dataCurta(p.serie[p.serie.length - 1].dia)} · horário de Brasília` : undefined
  const acoes = <><BotaoLink href="/financeiro/contas">Contas e vencimentos</BotaoLink><BotaoLink href="/financeiro/bancos">Bancos</BotaoLink></>

  if (!p) return (
    <div className="space-y-5 pb-8">
      <CabecalhoTela area="Financeiro" titulo="Caixa de 30 dias" descricao="Vencimentos em aberto e estimativa de saldo, a partir de hoje." acoes={acoes} />
      <Aviso>O painel fica disponível quando o Financeiro estiver configurado neste ambiente.</Aviso>
    </div>
  )

  const totReceber = p.serie.reduce((s, d) => s + d.receber + d.atrasadoReceber, ZERO)
  const totPagar = p.serie.reduce((s, d) => s + d.pagar + d.atrasadoPagar, ZERO)
  return (
    <div className="space-y-5 pb-8">
      <CabecalhoTela area="Financeiro" titulo="Caixa de 30 dias" descricao={periodo} acoes={acoes} />

      <PainelCockpit aria-label="Resumo do caixa">
        <GradeKpi>
          <KpiCockpit rotulo="Saldo interno hoje" valor={p.saldoInicial === null ? 'Sem saldo' : <Dinheiro centavos={String(p.saldoInicial)} animar="projecao:saldo" />} detalhe="Contas correntes" />
          <KpiCockpit rotulo="A receber em 30 dias" tom="positivo" valor={<Dinheiro centavos={String(p.receber)} animar="projecao:receber" />} />
          <KpiCockpit rotulo="A pagar em 30 dias" tom="negativo" valor={<Dinheiro centavos={String(p.pagar)} animar="projecao:pagar" />} />
          <KpiCockpit rotulo="Saldo estimado ao fim" destaque tom={p.previsto !== null && p.previsto < ZERO ? 'negativo' : 'ouro'}
            valor={p.previsto === null ? 'Não estimado' : <Dinheiro centavos={String(p.previsto)} animar="projecao:previsto" />} />
        </GradeKpi>
      </PainelCockpit>

      {p.saldoInicial === null && <Aviso>Nenhuma conta corrente cadastrada. Os vencimentos já aparecem, mas o saldo não é estimado.</Aviso>}
      {p.negativoEm && <Aviso tom="negativo">
        {p.negativoEm === p.serie[0].dia ? 'A estimativa sinaliza caixa negativo hoje.' : 'Primeiro saldo estimado negativo em ' + dataCurta(p.negativoEm) + '.'}
        {p.minimo && <> Menor saldo no período: <Dinheiro centavos={String(p.minimo.valor)} compacto="nunca" className="font-semibold" />.</>}
      </Aviso>}
      {(p.atrasado.pagar > ZERO || p.atrasado.receber > ZERO) && <Aviso>
        Atrasadas em aberto, já somadas em hoje: a pagar <Dinheiro centavos={String(p.atrasado.pagar)} compacto="nunca" className="font-semibold" /> · a receber <Dinheiro centavos={String(p.atrasado.receber)} compacto="nunca" className="font-semibold" />.
      </Aviso>}

      <GraficoCaixa semanas={p.semanas} />

      <Cartao titulo="Dia a dia" descricao="Parte do saldo interno das contas correntes (não do extrato), sem investimentos; assume pagamento e recebimento integrais no dia previsto.">
        <TabelaERP rotulo="Projeção dia a dia" alturaMax="26rem">
          <thead><tr><th>Data</th><th className="n">A receber</th><th className="n">A pagar</th><th className="n">Saldo estimado</th></tr></thead>
          <tbody>
            {p.serie.map(d => (
              <tr key={d.dia}>
                <td className="num">{dataCurta(d.dia)}{d.atrasadoPagar + d.atrasadoReceber > ZERO && <span className="ml-2 font-sans text-xs text-[#9A5B00]">inclui atrasadas</span>}</td>
                <td className="n"><Dinheiro centavos={String(d.receber + d.atrasadoReceber)} compacto="nunca" /></td>
                <td className="n"><Dinheiro centavos={String(d.pagar + d.atrasadoPagar)} compacto="nunca" /></td>
                <td className={'n ' + (d.previsto !== null && d.previsto < ZERO ? 'text-[#B42318]' : '')}>{d.previsto === null ? '—' : <Dinheiro centavos={String(d.previsto)} compacto="nunca" />}</td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr>
            <td>Total 30 dias</td>
            <td className="n"><Dinheiro centavos={String(totReceber)} compacto="nunca" /></td>
            <td className="n"><Dinheiro centavos={String(totPagar)} compacto="nunca" /></td>
            <td className="n">{p.previsto === null ? '—' : <Dinheiro centavos={String(p.previsto)} compacto="nunca" />}</td>
          </tr></tfoot>
        </TabelaERP>
      </Cartao>
    </div>
  )
}
