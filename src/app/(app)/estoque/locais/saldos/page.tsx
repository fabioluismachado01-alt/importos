import { BotaoLink, CabecalhoTela } from '@/components/central/ui'
import { EstSaldoLocalView } from '@/components/estoque/EstSaldoLocalView'
import { getAuthContext } from '@/lib/auth'
import { idMovimentoLocal, resumoSaldoLocal, somaEntradasFisicas } from '@/lib/central/est-movimento-local'
import { prisma } from '@/lib/prisma'

export const metadata = { title: 'Saldo físico por local' }

export default async function SaldoLocalPage({ searchParams }: { searchParams: Promise<{ produto?: string | string[] }> }) {
  const { workspaceId: workspace_id, user } = await getAuthContext()
  const id = idMovimentoLocal.safeParse((await searchParams).produto)
  const [produtos, membro] = await Promise.all([
    prisma.produto_catalogo.findMany({ where: { workspace_id }, orderBy: [{ ativo: 'desc' }, { nome: 'asc' }, { id: 'asc' }],
      select: { id: true, nome: true, sku_interno: true, ativo: true } }),
    prisma.workspace_membro.findFirst({ where: { workspace_id, user_id: user.id, role: 'OWNER' }, select: { id: true } }),
  ])
  const produto = id.success ? produtos.find(p => p.id === id.data) : null
  const dados = produto ? await prisma.$transaction(async tx => {
    const where = { workspace_id, produto_id: produto.id }
    const locais = await tx.est_local.findMany({ where: { workspace_id }, orderBy: [{ ativo: 'desc' }, { nome: 'asc' }, { id: 'asc' }],
      select: { id: true, nome: true, codigo: true, ativo: true } })
    const aberturas = await tx.est_movimento_local.findMany({ where: { ...where, origem_id: null, saldo_antes: null }, select: { destino_id: true } })
    const entradas = await tx.est_movimento_local.groupBy({ by: ['destino_id'], where, _sum: { quantidade: true, saldo_contado: true, saldo_antes: true } })
    const saidas = await tx.est_movimento_local.groupBy({ by: ['origem_id'], where: { ...where, origem_id: { not: null } }, _sum: { quantidade: true } })
    const historico = await tx.est_movimento_local.findMany({ where, take: 50, orderBy: [{ created_at: 'desc' }, { chave: 'desc' }],
      select: { chave: true, origem_id: true, destino_id: true, quantidade: true, referencia: true, created_at: true, registrado_por: true, saldo_antes: true, saldo_contado: true, motivo_ajuste: true } })
    const membros = await tx.workspace_membro.findMany({ where: { workspace_id, user_id: { in: historico.map(h => h.registrado_por) } },
      select: { user_id: true, user: { select: { nome: true } } } })
    const saldos = resumoSaldoLocal(aberturas.map(a => a.destino_id),
      entradas.map(e => ({ id: e.destino_id, total: somaEntradasFisicas(e._sum) })),
      saidas.flatMap(s => s.origem_id ? [{ id: s.origem_id, total: s._sum.quantidade ?? 0 }] : []))
    const nomes = new Map(membros.map(m => [m.user_id, m.user.nome]))
    return {
      locais: locais.map(l => ({ ...l, saldo: saldos.get(l.id) ?? null })),
      historico: historico.map(h => ({
        chave: h.chave, origem: h.origem_id ? locais.find(l => l.id === h.origem_id)?.nome ?? 'Local não encontrado' : null,
        destino: locais.find(l => l.id === h.destino_id)?.nome ?? 'Local não encontrado', quantidade: h.quantidade,
        saldoAntes: h.saldo_antes, saldoContado: h.saldo_contado, motivo: h.motivo_ajuste,
        referencia: h.referencia, instante: h.created_at.toISOString(), autor: nomes.get(h.registrado_por) ?? 'Ex-integrante',
      })),
    }
  }, { isolationLevel: 'RepeatableRead' }).catch(e => {
    if (typeof e === 'object' && e !== null && 'code' in e && (e.code === 'P2021' || e.code === 'P2022')) return null
    throw e
  }) : null

  return <div className="space-y-4 pb-6">
    <CabecalhoTela area="Estoque" titulo="Saldo físico por local" descricao="Registre contagens, ajustes e transferências entre depósitos. Este controle não modifica o estoque geral, o PEPS nem os saldos dos marketplaces."
      acoes={<BotaoLink href="/estoque/locais">Voltar para locais</BotaoLink>} />
    <EstSaldoLocalView key={produto?.id ?? 'nenhum'} produtos={produtos} produto={produto ?? null} dados={dados} dono={Boolean(membro)} />
  </div>
}
