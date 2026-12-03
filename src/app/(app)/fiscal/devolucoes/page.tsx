import { getAuthContext } from '@/lib/auth'
import { DevolucoesXml } from '@/components/fiscal/DevolucoesXml'
import { CabecalhoTela } from '@/components/central/ui'
export const metadata={title:'Conferência de devoluções'}
export default async function Page(){
 await getAuthContext()
 return <div className="space-y-4 pb-6">
  <CabecalhoTela area="Fiscal · Devoluções nacionais" titulo="Conferir XML de devolução" descricao="Leia a NF-e de devolução e compare os dados declarados com o XML da nota de origem." />
  <DevolucoesXml/>
 </div>
}
