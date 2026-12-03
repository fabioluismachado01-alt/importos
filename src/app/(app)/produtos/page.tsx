import { BotaoLink, CabecalhoTela } from '@/components/central/ui'
import { getProdutos } from '@/actions/produtos'
import { getAlertasCatalogo } from '@/actions/alertas-catalogo'
import { ProdutosView } from '@/components/produtos/ProdutosView'
import { AlertasCatalogoBanner } from '@/components/dashboard/AlertasCatalogoBanner'

export const metadata = { title: 'Produtos' }

export default async function ProdutosPage() {
  const [produtos, alertas] = await Promise.all([
    getProdutos(),
    getAlertasCatalogo(),
  ])

  return (
    <div className="space-y-6">
      <CabecalhoTela area="Estoque" titulo="Produtos / SKUs" descricao="Catálogo de produtos importados com custos e precificação por canal" acoes={<><BotaoLink href="/estoque/locais">Locais de estoque</BotaoLink><BotaoLink href="/estoque/kits">Kits de produtos</BotaoLink></>} />
      <AlertasCatalogoBanner alertas={alertas} />
      <ProdutosView produtos={produtos} />
    </div>
  )
}
