import Link from 'next/link'
import { getAuthContext } from '@/lib/auth'
import { fmtCentavos, alertaTabelaFinanceira } from '@/lib/central/contas'
import { carregarProjecaoCaixa } from '@/lib/central/caixa-projecao-server'
import { GraficoCaixa } from '@/components/dashboard/GraficoCaixa'
import { Valor } from '@/components/privacidade/Privacidade'

export const metadata = { title: 'Caixa de 30 dias | Central do Importador' }

const dataCurta = (data: string) => data.slice(5).split('-').reverse().join('/')

export default async function ProjecaoPage() {
  const { workspaceId } = await getAuthContext()
  const p = await carregarProjecaoCaixa(workspaceId).catch(e => {
    if (alertaTabelaFinanceira(e)) return null
    throw e
  })
  return <div className="space-y-5 pb-8">
    <header className="rounded-2xl border-t-2 border-ouro bg-gradient-to-br from-marinho to-marinho-2 p-5 text-white sm:p-7">
      <p className="text-xs font-bold uppercase tracking-widest text-ouro">Financeiro · Painel de comando</p>
      <h1 className="mt-1 text-2xl font-black sm:text-3xl">Caixa de 30 dias</h1>
      <p className="mt-2 text-sm text-slate-200">Vencimentos em aberto e estimativa de saldo, a partir de hoje.</p>
      {p && <p className="mt-2 text-xs font-semibold text-ouro">{dataCurta(p.serie[0].dia)} a {dataCurta(p.serie[p.serie.length - 1].dia)} · Horário de Brasília</p>}
    </header>
    {!p ? <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
      O painel ficará disponível quando o Financeiro estiver configurado neste ambiente.
    </p> : <>
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {([['Saldo interno hoje', p.saldoInicial], ['A receber em 30 dias', p.receber], ['A pagar em 30 dias', p.pagar], ['Saldo estimado ao fim', p.previsto]] as const).map(([label, valor]) =>
          <div key={label} className="min-w-0 rounded-2xl border border-[#E7E1D2] bg-white p-4">
            <dt className="text-sm font-semibold text-slate-700">{label}</dt>
            <dd className="mt-1 break-words text-xl font-bold text-marinho">{valor === null ? 'Sem saldo cadastrado' : <Valor>{fmtCentavos(valor)}</Valor>}</dd>
          </div>)}
      </dl>
      <p className="text-sm text-slate-700">A estimativa parte do saldo interno das contas correntes, não do extrato bancário. Exclui investimentos. Contas atrasadas em aberto entram hoje. Assume pagamento e recebimento integrais no dia previsto.</p>
      {p.saldoInicial === null && <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">Nenhuma conta corrente cadastrada. Os vencimentos já aparecem, mas o saldo não é estimado.</p>}
      {p.negativoEm && <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-900">
        {p.negativoEm === p.serie[0].dia ? 'A estimativa sinaliza caixa negativo hoje.' : 'Primeiro saldo estimado negativo em ' + dataCurta(p.negativoEm) + '.'} {p.minimo && <>Menor saldo no período: <Valor>{fmtCentavos(p.minimo.valor)}</Valor>.</>}
      </p>}
      <section aria-labelledby="vencido-caixa" className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
        <h2 id="vencido-caixa" className="font-bold text-amber-950">Atrasadas · em aberto, incluídas hoje na projeção</h2>
        <p className="mt-1 text-sm text-amber-950">A pagar: <strong><Valor>{fmtCentavos(p.atrasado.pagar)}</Valor></strong> · A receber: <strong><Valor>{fmtCentavos(p.atrasado.receber)}</Valor></strong></p>
      </section>
      <GraficoCaixa semanas={p.semanas} />
      <details className="rounded-2xl border border-[#E7E1D2] bg-white p-4">
        <summary className="cursor-pointer font-bold text-marinho">Consultar por dia</summary>
        <div className="mt-3 space-y-2">
          {p.serie.map(d => <dl className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2 text-sm sm:grid-cols-4" key={d.dia}>
            <div><dt className="text-slate-600">Data</dt><dd className="font-semibold">{dataCurta(d.dia)}</dd></div>
            <div><dt className="text-slate-600">A receber</dt><dd className="break-words font-semibold"><Valor>{fmtCentavos(d.receber)}</Valor>{d.atrasadoReceber > BigInt(0) && <span className="block text-xs text-amber-900">+ <Valor>{fmtCentavos(d.atrasadoReceber)}</Valor> atrasadas</span>}</dd></div>
            <div><dt className="text-slate-600">A pagar</dt><dd className="break-words font-semibold"><Valor>{fmtCentavos(d.pagar)}</Valor>{d.atrasadoPagar > BigInt(0) && <span className="block text-xs text-amber-900">+ <Valor>{fmtCentavos(d.atrasadoPagar)}</Valor> atrasadas</span>}</dd></div>
            <div><dt className="text-slate-600">Saldo estimado</dt><dd className="break-words font-semibold">{d.previsto === null ? 'Não estimado' : <Valor>{fmtCentavos(d.previsto)}</Valor>}</dd></div>
          </dl>)}
        </div>
      </details>
    </>}
    <div className="flex flex-wrap gap-3">
      <Link className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-marinho" href="/financeiro/contas">Ver contas e vencimentos</Link>
      <Link className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-marinho" href="/financeiro/bancos">Ver bancos e investimentos</Link>
    </div>
  </div>
}
