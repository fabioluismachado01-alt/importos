import { getAuthContext } from '@/lib/auth'
import { carregarRegistroFiscal } from '@/lib/central/fiscal-registro-server'
import { PreviaXmlEntrada } from '@/components/fiscal/PreviaXmlEntrada'
import { CabecalhoTela } from '@/components/central/ui'

export const metadata={title:'Prévia de NF-e de entrada'}
export default async function Page(){
 const {workspaceId,user}=await getAuthContext()
 const contexto=await carregarRegistroFiscal(workspaceId,user.id)
 return <div className="space-y-5 pb-6">
  <CabecalhoTela area="Fiscal · Entrada nacional" titulo="Prévia do XML de NF-e" descricao="Confira emitente, destinatário, chave, itens e valores. Não há emissão, transmissão à SEFAZ nem lançamento no estoque ou financeiro." />
  <PreviaXmlEntrada contexto={contexto}/>
 </div>
}
