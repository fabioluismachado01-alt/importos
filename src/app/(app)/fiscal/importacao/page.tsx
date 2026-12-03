import { getAuthContext } from '@/lib/auth'
import { DuimpRascunho } from '@/components/fiscal/DuimpRascunho'
export const metadata={title:'Rascunho de entrada da importação'}
export default async function Page(){
 await getAuthContext()
 return <div className="space-y-5 pb-6">
  <header className="rounded-3xl border-t-2 border-ouro bg-gradient-to-br from-marinho to-marinho-2 p-5 text-white sm:p-7">
   <p className="text-xs font-bold uppercase tracking-widest text-ouro">Fiscal · Importação</p>
   <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Rascunho de NF-e de importação</h1>
   <p className="mt-2 max-w-2xl text-sm text-slate-200">Transcreva os dados básicos da DUIMP para conferência. A tela não consulta o Siscomex, não calcula tributos, não emite XML nem transmite para a SEFAZ. Os dados ficam nesta aba; o download gera uma cópia local sem valor fiscal.</p>
  </header>
  <DuimpRascunho/>
 </div>
}
