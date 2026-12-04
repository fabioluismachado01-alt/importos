import { BotaoLink, CabecalhoTela } from '@/components/central/ui'
import { EstLocalView } from '@/components/estoque/EstLocalView'
import { getAuthContext } from '@/lib/auth'
import { tabelaLocalEstoqueAusente } from '@/lib/central/est-local'
import { prisma } from '@/lib/prisma'

export const metadata = { title: 'Locais de estoque' }

export default async function LocaisEstoquePage() {
  const { workspaceId: workspace_id, user } = await getAuthContext()
  const dados = await Promise.all([
    prisma.est_local.findMany({
      where: { workspace_id },
      orderBy: [{ ativo: 'desc' }, { nome: 'asc' }, { codigo: 'asc' }],
      select: { id: true, codigo: true, nome: true, tipo: true, ativo: true },
    }),
    prisma.workspace_membro.findFirst({ where: { user_id: user.id, workspace_id, role: 'OWNER' }, select: { id: true } }),
  ]).catch(e => {
    if (tabelaLocalEstoqueAusente(e)) return null
    throw e
  })
  return <div className="space-y-4 pb-6">
    <CabecalhoTela area="Estoque" titulo="Locais de estoque"
      descricao="Cadastre seus locais próprios, Full e outros depósitos. Este cadastro não atribui saldos, não afeta movimentações e não altera o PEPS."
      acoes={<><BotaoLink href="/estoque">Voltar para produtos</BotaoLink><BotaoLink href="/estoque/locais/saldos">Saldo físico por local</BotaoLink></>} />
    {dados ? <EstLocalView locais={dados[0]} podeAlterar={Boolean(dados[1])} /> : <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">O cadastro de locais ainda não foi habilitado neste ambiente. O estoque atual continua funcionando sem mudanças.</p>}
  </div>
}
