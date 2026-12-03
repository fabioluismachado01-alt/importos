import { createHash } from 'node:crypto'
import { getAuthContext } from '@/lib/auth'
import { hojeBrasilia } from '@/lib/central/contas'
import { PainelImportacoesView } from '@/components/ferramentas/PainelImportacoesView'
import { BotaoLink, CabecalhoTela } from '@/components/central/ui'

export const metadata = { title: 'Painel de importações | Central do Importador' }

export default async function PainelImportacoes() {
  const { workspaceId, user } = await getAuthContext()
  const chave = 'central-importacao-v1:'+createHash('sha256').update(JSON.stringify([workspaceId,user.id])).digest('hex')
  return <div className="space-y-4 pb-8">
    <CabecalhoTela area="Importação · Acompanhamento" titulo="Painel de importações" descricao="Separe suas operações e acompanhe etapas e prazos de cada carga." />
    <PainelImportacoesView key={chave} chave={chave} hoje={hojeBrasilia()} />
    <BotaoLink href="/importacao">Abrir checklist original e ferramentas</BotaoLink>
  </div>
}
