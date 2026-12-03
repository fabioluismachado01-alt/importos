import { getAuthContext } from '@/lib/auth'
import { DevolucoesXml } from '@/components/fiscal/DevolucoesXml'
export const metadata={title:'Conferência de devoluções'}
export default async function Page(){
 await getAuthContext()
 return <div className="space-y-4 pb-6">
  <header className="rounded-3xl border-t-2 border-ouro bg-gradient-to-br from-marinho to-marinho-2 p-5 text-white sm:p-7">
   <p className="text-xs font-bold uppercase tracking-widest text-ouro">Fiscal · Devoluções nacionais</p>
   <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Conferir XML de devolução</h1>
   <p className="mt-2 max-w-2xl text-sm text-slate-200">Leia a NF-e de devolução e compare os dados declarados com o XML da nota de origem.</p>
  </header>
  <DevolucoesXml/>
 </div>
}
