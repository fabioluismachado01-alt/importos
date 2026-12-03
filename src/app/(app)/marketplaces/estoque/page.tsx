import { CabecalhoTela } from '@/components/central/ui'
import { getMLEstoque, getMLConexoes } from '@/actions/ml'
import { MLEstoqueView } from '@/components/marketplaces/MLEstoqueView'

export default async function EstoquePage() {
  const [estoques, conexoes] = await Promise.all([
    getMLEstoque(),
    getMLConexoes(),
  ])

  return (
    <div className="flex flex-col min-h-full">
      <div className="px-6 py-4">
        <CabecalhoTela area="Estoque · Mercado Livre" titulo="Estoque ao Vivo" descricao="Quantidades em tempo real direto da API do Mercado Livre" />
      </div>
      <MLEstoqueView estoques={estoques} conexoes={conexoes as any} />
    </div>
  )
}
