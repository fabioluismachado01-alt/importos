import { getAuthContext } from '@/lib/auth'
import { SaidaMarketplaceXml } from '@/components/fiscal/SaidaMarketplaceXml'
import { SaidasEmLote } from '@/components/fiscal/SaidasEmLote'
import { CabecalhoTela } from '@/components/central/ui'
export const metadata={title:'Conferência de notas de saída'}
export default async function Page(){
 await getAuthContext()
 return <div className="space-y-4 pb-6">
  <CabecalhoTela area="Fiscal · Marketplaces" titulo="Conferir NF-e de saída" descricao="Compare o XML nacional da plataforma com o pedido e o valor bruto da venda. Ainda não é uma integração com os canais." />
  <SaidasEmLote/>
  <SaidaMarketplaceXml/>
 </div>
}
