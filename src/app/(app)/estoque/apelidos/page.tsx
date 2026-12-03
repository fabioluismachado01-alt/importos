import { BotaoLink, CabecalhoTela } from '@/components/central/ui'
import { EstSkuAliasView } from '@/components/estoque/EstSkuAliasView'
import { getAuthContext } from '@/lib/auth'
import { tabelaSkuAliasAusente } from '@/lib/central/est-sku-alias'
import { prisma } from '@/lib/prisma'

export const metadata = { title: 'Apelidos de SKU por canal' }

export default async function ApelidosSkuPage() {
  const { workspaceId: workspace_id, user } = await getAuthContext()
  const dados = await Promise.all([
    prisma.est_sku_alias.findMany({
      where: { workspace_id, produto: { workspace_id } },
      orderBy: [{ canal: 'asc' }, { alias: 'asc' }],
      select: { id: true, canal: true, alias: true, produto: { select: { nome: true, sku_interno: true, ativo: true } } },
    }),
    prisma.workspace_membro.findFirst({ where: { user_id: user.id, workspace_id, role: 'OWNER' }, select: { id: true } }),
  ]).catch(e => {
    if (tabelaSkuAliasAusente(e)) return null
    throw e
  })
  return <div className="space-y-4 pb-6">
    <CabecalhoTela area="Estoque" titulo="Apelidos de SKU por canal"
      descricao="Use o mapa para identificar o SKU interno no CSV de vendas. O SKU interno exato sempre tem prioridade. Apelidos não autorizam nenhuma baixa: corrija o CSV e gere outra prévia."
      acoes={<BotaoLink href="/estoque/vendas">Voltar para baixas por CSV</BotaoLink>} />
    {dados ? <EstSkuAliasView vinculos={dados[0]} podeAlterar={Boolean(dados[1])} /> : <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">O mapa de apelidos ainda não foi habilitado neste ambiente. A prévia continua aceitando apenas SKUs internos exatos.</p>}
  </div>
}
