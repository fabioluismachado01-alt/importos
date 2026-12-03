import { hojeBrasilia } from '@/lib/central/contas'
import { getAuthContext } from '@/lib/auth'
import { RepassesArquivoView } from '@/components/marketplaces/RepassesArquivoView'
import { CabecalhoTela } from '@/components/central/ui'

export const metadata = { title: 'Conferência de repasses | Central do Importador' }

export default async function RepassesPage() {
  await getAuthContext()
  return <div className="space-y-4 pb-6">
    <CabecalhoTela area="Vendas · Conferência local" titulo="Conferência de repasses" descricao="Compare o líquido previsto com o recebido e veja o que explica o valor de cada pedido." />
    <RepassesArquivoView hoje={hojeBrasilia()} />
  </div>
}
