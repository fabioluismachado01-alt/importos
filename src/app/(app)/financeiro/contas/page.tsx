import { randomUUID } from 'node:crypto'
import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { alertaTabelaFinanceira, dateSql, fmtCentavos, hojeBrasilia } from '@/lib/central/contas'
import { BaixarParcela, FormContaCentral } from '@/components/financeiro/FormContaCentral'
import { Valor, Nome } from '@/components/privacidade/Privacidade'

export const metadata = { title: 'Contas a pagar e receber' }
const LIMITE = 150

async function bancosDoEspaco(workspace_id: string) {
  try {
    return await prisma.fin_caixa.findMany({ where: { workspace_id }, orderBy: { nome: 'asc' }, select: { id: true, nome: true } })
  } catch (erro) {
    if (alertaTabelaFinanceira(erro)) return []
    throw erro
  }
}

function dataBr(data: Date) {
  return data.toISOString().slice(0, 10).split('-').reverse().join('/')
}

async function carregar(workspace_id: string) {
  const abertas = { workspace_id, liquidada_em: null }
  return prisma.$transaction([
    prisma.fin_parcela.findMany({
      where: { workspace_id },
      orderBy: [{ liquidada_em: { sort: 'asc', nulls: 'first' } }, { vencimento: 'asc' }, { id: 'asc' }],
      take: LIMITE + 1,
      include: { conta: { select: { tipo: true, descricao: true, contraparte: true, categoria: true } } },
    }),
    prisma.fin_parcela.aggregate({ where: { ...abertas, conta: { tipo: 'PAGAR' } }, _sum: { valor_centavos: true } }),
    prisma.fin_parcela.aggregate({ where: { ...abertas, conta: { tipo: 'RECEBER' } }, _sum: { valor_centavos: true } }),
  ])
}

export default async function ContasCentralPage() {
  const { workspaceId } = await getAuthContext()
  const hoje = hojeBrasilia()
  const cabecalho = <header><p className="text-xs font-bold uppercase tracking-widest text-[#7A5E0C]">Financeiro</p>
    <h1 className="mt-1 text-2xl font-bold text-marinho sm:text-3xl">Contas a pagar e receber</h1>
    <p className="mt-1 text-sm text-slate-700">Controle parcelas e vencimentos. A baixa pode atualizar o saldo interno, mas não movimenta dinheiro no banco.</p></header>

  let resultado: Awaited<ReturnType<typeof carregar>>
  try { resultado = await carregar(workspaceId) } catch (erro) {
    if (!alertaTabelaFinanceira(erro)) throw erro
    return <div className="space-y-4">{cabecalho}<p role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
      O Financeiro ainda aguarda a configuração do banco deste ambiente. Nenhuma conta foi gravada.
    </p></div>
  }

  const [parcelas, pagar, receber] = resultado
  const bancos = await bancosDoEspaco(workspaceId)
  return (
    <div className="space-y-5 pb-6">
      {cabecalho}
      <div className="grid gap-3 sm:grid-cols-2">
        {[{ label: 'A pagar em aberto', soma: pagar }, { label: 'A receber em aberto', soma: receber }].map(({ label, soma }) => (
          <div key={label} className="rounded-2xl border border-[#E7E1D2] bg-white p-4">
            <p className="text-sm font-semibold text-slate-700">{label}</p>
            <p className="mt-1 break-words font-mono text-xl font-bold text-marinho"><Valor>{fmtCentavos(soma._sum.valor_centavos ?? BigInt(0))}</Valor></p>
          </div>
        ))}
      </div>
      <FormContaCentral hoje={hoje} chave={randomUUID()} />
      <section className="rounded-2xl border border-[#E7E1D2] bg-white p-4 sm:p-6">
        <h2 className="text-lg font-bold text-marinho">Parcelas</h2>
        {parcelas.length > LIMITE && <p className="mt-2 text-xs text-slate-600">Mostrando {LIMITE} parcelas, com as em aberto primeiro. Os totais incluem todas as contas em aberto.</p>}
        {parcelas.length === 0 ? <p className="mt-3 text-sm text-slate-600">Nenhuma conta cadastrada neste espaço.</p> : (
          <ul className="mt-3 divide-y divide-slate-200">
            {parcelas.slice(0, LIMITE).map(item => {
              const tipo = item.conta.tipo === 'PAGAR' ? 'PAGAR' : 'RECEBER'
              const atrasada = !item.liquidada_em && item.vencimento < dateSql(hoje)
              return (
                <li key={item.id} className="grid gap-2 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(9rem,auto)_auto] sm:items-center">
                  <div className="min-w-0 break-words">
                    <p className="font-bold text-marinho">{item.conta.descricao}</p>
                    <p className="text-xs leading-5 text-slate-600">{[tipo === 'PAGAR' ? 'A pagar' : 'A receber', 'Parcela ' + item.numero].join(' · ')}{item.conta.contraparte && <> · <Nome>{item.conta.contraparte}</Nome></>}{item.conta.categoria && ' · ' + item.conta.categoria}</p>
                  </div>
                  <div>
                    <p className="font-mono text-sm font-bold text-marinho"><Valor>{fmtCentavos(item.valor_centavos)}</Valor></p>
                    <p className={'text-xs ' + (atrasada ? 'font-bold text-red-800' : 'text-slate-600')}>{atrasada ? 'Vencida em ' : 'Vence em '}{dataBr(item.vencimento)}</p>
                  </div>
                  {item.liquidada_em ? <p className="text-xs font-bold text-emerald-800">Baixada em {dataBr(item.liquidada_em)}</p> : <BaixarParcela id={item.id} tipo={tipo} bancos={bancos} hoje={hoje} />}
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
