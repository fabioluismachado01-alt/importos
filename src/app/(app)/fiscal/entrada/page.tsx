import { getAuthContext } from '@/lib/auth'
import { PreviaXmlEntrada } from '@/components/fiscal/PreviaXmlEntrada'

export const metadata={title:'Prévia de NF-e de entrada'}
export default async function Page(){
 await getAuthContext()
 return <div className="space-y-5 pb-6">
  <header className="rounded-3xl border-t-2 border-ouro bg-gradient-to-br from-marinho to-marinho-2 p-5 text-white sm:p-7">
   <p className="text-xs font-bold uppercase tracking-widest text-ouro">Fiscal · Entrada nacional</p>
   <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Prévia do XML de NF-e</h1>
   <p className="mt-2 max-w-2xl text-sm text-slate-200">Confira emitente, destinatário, chave, itens e valores. Não há emissão, transmissão nem lançamento de dados nesta tela.</p>
  </header>
  <PreviaXmlEntrada/>
 </div>
}
