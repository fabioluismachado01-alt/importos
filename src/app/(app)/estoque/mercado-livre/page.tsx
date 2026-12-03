import { getAuthContext } from '@/lib/auth'
import { hojeBrasilia } from '@/lib/central/contas'
import { EstoqueMercadoLivre } from '@/components/estoque/EstoqueMercadoLivre'
import { BotaoLink, CabecalhoTela } from '@/components/central/ui'

export const metadata={title:'Baixas do Mercado Livre'}

export default async function Page() {
 await getAuthContext()
 return <div className="space-y-5 pb-6">
  <CabecalhoTela area="Estoque próprio · Mercado Livre" titulo="Baixas por pedido do Mercado Livre" descricao="Revise os pedidos já sincronizados. A Central só baixa após sua confirmação e deixa Full, logística indefinida e pedidos com ocorrência fora da gravação." acoes={<><BotaoLink href="/estoque/movimentacoes">Ver movimentações e saldo</BotaoLink></>} />
  <EstoqueMercadoLivre hoje={hojeBrasilia()}/>
 </div>
}
