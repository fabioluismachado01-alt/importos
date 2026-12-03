import { getAuthContext } from '@/lib/auth'
import { hojeMentoria } from '@/lib/central/mentorias'
import { PedidosArquivoView } from '@/components/marketplaces/PedidosArquivoView'
import { BotaoLink, CabecalhoTela } from '@/components/central/ui'
export const metadata={title:'Prévia de pedidos por arquivo'}
export default async function Page(){
 await getAuthContext()
 return <div className="space-y-4 pb-6">
  <CabecalhoTela area="Vendas · Conferência local" titulo="Prévia de pedidos por arquivo" descricao="Carregue o CSV no formato da Central e compare um pedido com o XML de saída. Os arquivos ficam no navegador. Não há sincronização nem movimentação." />
  <BotaoLink href="/vendas/repasses">Conferir repasses por pedido</BotaoLink>
  <PedidosArquivoView hoje={hojeMentoria().toISOString().slice(0,10)}/>
 </div>
}
