import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { alertaTabelaFinanceira } from '@/lib/central/contas'
import { PreviaOfx } from '@/components/financeiro/PreviaOfx'

export const metadata = { title: 'Extrato OFX' }

async function carregarParcelas(workspace_id: string) {
  try {
    return await prisma.fin_parcela.findMany({
      where: { workspace_id, liquidada_em: null },
      take: 501, orderBy: [{ vencimento: 'asc' }, { id: 'asc' }],
      select: { id: true, vencimento: true, valor_centavos: true, conta: { select: { tipo: true, descricao: true } } },
    })
  } catch (e) {
    if (alertaTabelaFinanceira(e)) return null
    throw e
  }
}

async function carregarBancosEConciliacoes(workspace_id: string) {
  try {
    return await prisma.$transaction([
      prisma.fin_caixa.findMany({ where: { workspace_id }, orderBy: { nome: 'asc' }, select: { id: true, nome: true, conta_final: true } }),
      prisma.fin_conciliacao_ofx.findMany({
        where: { workspace_id, fitid_ativo: { not: null } }, orderBy: { created_at: 'desc' }, take: 1000, select: { conta_id: true, fitid: true },
      }),
      prisma.fin_ofx_arquivo.findMany({
        where: { workspace_id }, orderBy: { created_at: 'desc' }, take: 200, select: { conta_id: true, arquivo_sha256: true, created_at: true },
      }),
    ])
  } catch (e) {
    if (alertaTabelaFinanceira(e)) return [[], [], []] as const
    throw e
  }
}

export default async function OfxCentralPage() {
  const { workspaceId } = await getAuthContext()
  const [dados, [bancos, vinculos, arquivos]] = await Promise.all([carregarParcelas(workspaceId), carregarBancosEConciliacoes(workspaceId)])
  const parcelas = (dados ?? []).slice(0, 500).flatMap(p => {
    const valor = Number(p.valor_centavos)
    if (!Number.isSafeInteger(valor)) return []
    return [{ id: p.id, data: p.vencimento.toISOString().slice(0, 10), centavos: p.conta.tipo === 'PAGAR' ? -valor : valor, descricao: p.conta.descricao }]
  })
  return (
    <div className="space-y-5 pb-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-[#7A5E0C]">Financeiro</p>
        <h1 className="mt-1 text-2xl font-bold text-marinho sm:text-3xl">Extrato OFX</h1>
        <p className="mt-1 text-sm text-slate-700">Revise os lançamentos do banco comparando data, valor e direção com as contas em aberto.</p>
      </header>
      {!dados && <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">Este ambiente ainda não tem as tabelas do Financeiro. É possível ler o arquivo, mas não comparar parcelas.</p>}
      <PreviaOfx parcelas={parcelas} limiteAtingido={(dados?.length ?? 0) > 500} bancos={[...bancos]} vinculos={[...vinculos]} arquivos={arquivos.map(a => ({ ...a, created_at: a.created_at.toISOString() }))} />
    </div>
  )
}
