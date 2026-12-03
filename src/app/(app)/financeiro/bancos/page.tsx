import { randomUUID } from 'node:crypto'
import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { alertaTabelaFinanceira, fmtCentavos, hojeBrasilia } from '@/lib/central/contas'
import { bancosRotulos, saldoBanco } from '@/lib/central/caixa'
import { rotulosMovimentos } from '@/lib/central/movimentos-caixa'
import { FormNovoCaixa, FormRendimentoCaixa, FormTransferenciaCaixa } from '@/components/financeiro/FormCaixaCentral'
import { BotaoEstorno } from '@/components/central/BotaoEstorno'
import { Valor, Nome } from '@/components/privacidade/Privacidade'

export const metadata = { title: 'Bancos e investimentos' }

function dataBr(data: Date) {
  return data.toISOString().slice(0, 10).split('-').reverse().join('/')
}

async function carregar(workspace_id: string) {
  return prisma.$transaction([
    prisma.fin_caixa.findMany({ where: { workspace_id }, orderBy: { nome: 'asc' } }),
    prisma.fin_transferencia.groupBy({ by: ['origem_id'], orderBy: { origem_id: 'asc' }, where: { workspace_id }, _sum: { centavos: true } }),
    prisma.fin_transferencia.groupBy({ by: ['destino_id'], orderBy: { destino_id: 'asc' }, where: { workspace_id }, _sum: { centavos: true } }),
    prisma.fin_movimento_caixa.groupBy({ by: ['conta_id'], orderBy: { conta_id: 'asc' }, where: { workspace_id }, _sum: { centavos: true } }),
    prisma.fin_movimento_caixa.findMany({
      where: { workspace_id }, orderBy: [{ data: 'desc' }, { created_at: 'desc' }], take: 80,
      include: { conta: { select: { nome: true } }, estorno: { select: { id: true } } },
    }),
    prisma.fin_transferencia.findMany({
      where: { workspace_id }, orderBy: [{ data: 'desc' }, { created_at: 'desc' }], take: 80,
      include: { origem: { select: { nome: true } }, destino: { select: { nome: true } }, estorno: { select: { id: true } } },
    }),
  ], { isolationLevel: 'RepeatableRead' })
}

export default async function Page() {
  const { workspaceId } = await getAuthContext()
  const cabecalho = <header><p className="text-xs font-bold uppercase tracking-widest text-[#7A5E0C]">Financeiro</p>
    <h1 className="mt-1 text-2xl font-bold text-marinho sm:text-3xl">Bancos e investimentos</h1>
    <p className="mt-1 text-sm text-slate-700">Saldos registrados na Central: abertura, transferências internas, rendimentos e baixas vinculadas. Não são saldos consultados nos bancos.</p></header>
  let dados: Awaited<ReturnType<typeof carregar>>
  try { dados = await carregar(workspaceId) } catch (e) {
    if (!alertaTabelaFinanceira(e)) throw e
    return <div className="space-y-4">{cabecalho}<p role="status" className="rounded-xl bg-amber-50 p-4 text-amber-900">Este ambiente ainda não está habilitado para gravar contas bancárias.</p></div>
  }
  const [contas, saidas, entradas, consolidados, registros, movimentos] = dados
  const porConta = new Map(consolidados.map(m => [m.conta_id, m._sum?.centavos]))
  const porOrigem = new Map(saidas.map(s => [s.origem_id, s._sum?.centavos]))
  const porDestino = new Map(entradas.map(e => [e.destino_id, e._sum?.centavos]))
  const saldos = contas.map(c => ({
    ...c, saldo: saldoBanco(c.inicial_centavos, porDestino.get(c.id) ?? null, porOrigem.get(c.id) ?? null) + (porConta.get(c.id) ?? BigInt(0)),
  }))
  const total = saldos.reduce((s, c) => s + c.saldo, BigInt(0))
  return <div className="space-y-5 pb-6">
    {cabecalho}
    <section aria-label="Saldos" className="rounded-2xl bg-marinho p-4 text-white sm:p-5">
      <p className="text-sm font-semibold text-slate-200">Saldo total registrado</p><p className="font-mono text-2xl font-bold text-ouro"><Valor>{fmtCentavos(total)}</Valor></p>
      {!contas.length && <p className="mt-3 text-sm text-slate-300">Nenhuma conta bancária cadastrada neste espaço.</p>}
      <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {saldos.map(c => <li key={c.id} className="min-w-0 break-words rounded-xl bg-white/10 p-3">
          <p className="font-bold">{c.nome}</p><p className="text-xs text-slate-300">{bancosRotulos[c.banco as keyof typeof bancosRotulos] ?? c.banco} · {c.tipo === 'INVESTIMENTO' ? 'Investimento' : 'Conta corrente'}</p>
          <p className="mt-2 font-mono font-bold"><Valor>{fmtCentavos(c.saldo)}</Valor></p><p className="text-xs text-slate-300">Abertura em {dataBr(c.aberta_em)}: <Valor>{fmtCentavos(c.inicial_centavos)}</Valor></p>
        </li>)}
      </ul>
    </section>
    <div className="grid gap-4 xl:grid-cols-2"><FormNovoCaixa hoje={hojeBrasilia()} /><FormTransferenciaCaixa contas={contas.map(c => ({ id: c.id, nome: c.nome }))} chave={randomUUID()} hoje={hojeBrasilia()} /></div>
    <FormRendimentoCaixa contas={contas.filter(c => c.tipo === 'INVESTIMENTO').map(c => ({ id: c.id, nome: c.nome }))} chave={randomUUID()} hoje={hojeBrasilia()} />
    <section className="rounded-2xl border border-[#E7E1D2] bg-white p-4 sm:p-5">
      <h2 className="text-lg font-bold text-marinho">Rendimentos e baixas vinculadas</h2>
      {!registros.length ? <p className="mt-2 text-sm text-slate-700">Nenhum movimento registrado.</p> : <ul className="mt-2 divide-y divide-slate-200">
        {registros.map(m => <li key={m.id} className="flex flex-wrap justify-between gap-2 break-words py-3 text-sm"><div>
          <p className="font-semibold text-marinho">{rotulosMovimentos[m.tipo] ?? m.tipo} · {m.conta.nome}</p>
          <p className="text-xs text-slate-600">{dataBr(m.data)} · <Nome>{m.descricao}</Nome></p>
          {m.estorno ? <p className="text-xs font-semibold text-slate-600">Estornado</p> : m.tipo !== 'ESTORNO' && <BotaoEstorno tipo="caixa" id={m.id} hoje={hojeBrasilia()} minimo={m.data.toISOString().slice(0, 10)} />}
        </div><p className="font-mono font-bold text-marinho"><Valor>{fmtCentavos(m.centavos)}</Valor></p></li>)}
      </ul>}
    </section>
    <section className="rounded-2xl border border-[#E7E1D2] bg-white p-4 sm:p-5">
      <h2 className="text-lg font-bold text-marinho">Histórico de transferências</h2>
      {!movimentos.length ? <p className="mt-2 text-sm text-slate-700">Ainda não há transferências registradas.</p> : <>
        <p className="mt-1 text-xs text-slate-600">Até 80 movimentações mais recentes.</p>
        <ul className="mt-2 divide-y divide-slate-200">
          {movimentos.map(m => <li key={m.id} className="flex flex-wrap justify-between gap-2 break-words py-3 text-sm"><div>
            <p className="font-semibold text-marinho">{m.origem.nome} → {m.destino.nome}</p><p className="text-xs text-slate-600">{dataBr(m.data)}{m.descricao ? ' · ' + m.descricao : ''}</p>
            {m.estorno ? <p className="text-xs font-semibold text-slate-600">Estornada</p> : !m.estorno_de_id && <BotaoEstorno tipo="transferencia" id={m.id} hoje={hojeBrasilia()} minimo={m.data.toISOString().slice(0, 10)} />}
          </div><p className="font-mono font-bold text-marinho"><Valor>{fmtCentavos(m.centavos)}</Valor></p></li>)}
        </ul>
      </>}
    </section>
  </div>
}
