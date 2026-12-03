import { getAuthContext } from '@/lib/auth'
import { InventarioArquivoView } from '@/components/estoque/InventarioArquivoView'
import { BotaoLink, CabecalhoTela } from '@/components/central/ui'

export const metadata = { title:'Conferência de inventário | Central do Importador' }

export default async function InventarioPage(){
  await getAuthContext()
  return <div className="space-y-4 pb-8">
    <CabecalhoTela area="Estoque · Conferência local" titulo="Conferência de inventário" descricao="Compare o saldo de referência com a contagem física por local e SKU, sem ajustar o estoque." />
    <InventarioArquivoView />
    <BotaoLink href="/estoque/movimentacoes">Ver movimentações de estoque</BotaoLink>
  </div>
}
