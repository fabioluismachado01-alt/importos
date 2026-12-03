import { getAuthContext } from '@/lib/auth'
import { modeloCsvEstoque } from '@/lib/central/vendas-estoque'
import { ImportarVendasEstoque } from '@/components/estoque/ImportarVendasEstoque'
import { BotaoLink, CabecalhoTela } from '@/components/central/ui'

export const metadata={title:'Baixas de vendas por CSV'}

export default async function Page() {
  await getAuthContext()
  return <div className="space-y-5 pb-6">
    <CabecalhoTela area="Estoque próprio" titulo="Baixas de vendas por CSV" descricao="Confira o relatório antes de registrar. Itens Full não baixam estoque próprio. Esta tela ainda não lê os formatos originais dos canais nem sincroniza anúncios." acoes={<><BotaoLink href="/estoque/movimentacoes">Ver saldo e movimentações</BotaoLink><BotaoLink href="/estoque/apelidos">Apelidos de SKU</BotaoLink></>} />
    <ImportarVendasEstoque modelo={modeloCsvEstoque}/>
  </div>
}
