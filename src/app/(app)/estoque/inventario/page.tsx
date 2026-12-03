import Link from 'next/link'
import { getAuthContext } from '@/lib/auth'
import { InventarioArquivoView } from '@/components/estoque/InventarioArquivoView'

export const metadata = { title:'Conferência de inventário | Central do Importador' }

export default async function InventarioPage(){
  await getAuthContext()
  return <div className="space-y-4 pb-8">
    <header className="rounded-2xl border-t-2 border-ouro bg-gradient-to-br from-marinho to-marinho-2 p-5 text-white sm:p-7">
      <p className="text-xs font-bold uppercase tracking-widest text-ouro">Estoque · Conferência local</p>
      <h1 className="mt-1 text-2xl font-black sm:text-3xl">Conferência de inventário</h1>
      <p className="mt-2 text-sm text-slate-200">Compare o saldo de referência com a contagem física por local e SKU, sem ajustar o estoque.</p>
    </header>
    <InventarioArquivoView />
    <Link href="/estoque/movimentacoes" className="inline-block rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-marinho">Ver movimentações de estoque</Link>
  </div>
}
