import { getAuthContext } from '@/lib/auth'
import { carregarRegistroFiscal } from '@/lib/central/fiscal-registro-server'
import { PreviaXmlEntrada } from '@/components/fiscal/PreviaXmlEntrada'

export const metadata={title:'Prévia de NF-e de entrada'}
export default async function Page(){
 const {workspaceId,user}=await getAuthContext()
 const contexto=await carregarRegistroFiscal(workspaceId,user.id)
 return <div className="space-y-5 pb-6">
  <header className="rounded-3xl border-t-2 border-ouro bg-gradient-to-br from-marinho to-marinho-2 p-5 text-white sm:p-7">
   <p className="text-xs font-bold uppercase tracking-widest text-ouro">Fiscal · Entrada nacional</p>
   <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Prévia do XML de NF-e</h1>
   <p className="mt-2 max-w-2xl text-sm text-slate-200">Confira emitente, destinatário, chave, itens e valores. Não há emissão, transmissão à SEFAZ nem lançamento no estoque ou financeiro.</p>
  </header>
  <PreviaXmlEntrada contexto={contexto}/>
 </div>
}
