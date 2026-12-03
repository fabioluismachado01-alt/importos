import { BotaoLink, CabecalhoTela } from '@/components/central/ui'
import { EstKitView } from '@/components/estoque/EstKitView'
import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export const metadata = { title: 'Kits de produtos' }

export default async function KitsPage() {
  const { workspaceId: workspace_id, user } = await getAuthContext()
  const dados = await Promise.all([
    prisma.produto_catalogo.findMany({
      where: { workspace_id, ativo: true }, orderBy: [{ nome: 'asc' }, { id: 'asc' }],
      select: { id: true, nome: true, sku_interno: true },
    }),
    prisma.est_kit_item.findMany({
      where: { workspace_id },
      orderBy: [{ kit: { nome: 'asc' } }, { kit_id: 'asc' }, { componente: { nome: 'asc' } }, { componente_id: 'asc' }],
      select: { quantidade: true, kit: { select: { id: true, nome: true, sku_interno: true, ativo: true } },
        componente: { select: { id: true, nome: true, sku_interno: true, ativo: true } } },
    }),
    prisma.workspace_membro.findFirst({ where: { user_id: user.id, workspace_id, role: 'OWNER' }, select: { id: true } }),
  ]).catch(e => {
    if (typeof e === 'object' && e !== null && 'code' in e && e.code === 'P2021') return null
    throw e
  })
  return <div className="space-y-4 pb-6">
    <CabecalhoTela area="Estoque" titulo="Kits de produtos"
      descricao="Defina quantas unidades de cada produto compõem um kit. O cadastro não monta kits físicos, não movimenta estoque e não altera o PEPS."
      acoes={<BotaoLink href="/estoque">Voltar para produtos</BotaoLink>} />
    {dados ? <EstKitView produtos={dados[0]} itens={dados[1]} podeAlterar={Boolean(dados[2])} /> :
      <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">O cadastro de kits ainda não foi habilitado neste ambiente. O estoque atual continua funcionando sem mudanças.</p>}
  </div>
}
