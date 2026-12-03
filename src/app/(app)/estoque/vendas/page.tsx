import Link from 'next/link'
import { getAuthContext } from '@/lib/auth'
import { modeloCsvEstoque } from '@/lib/central/vendas-estoque'
import { ImportarVendasEstoque } from '@/components/estoque/ImportarVendasEstoque'

export const metadata={title:'Baixas de vendas por CSV'}

export default async function Page() {
  await getAuthContext()
  return <div className="space-y-5 pb-6">
    <header className="rounded-2xl border-t-2 border-ouro bg-marinho p-5 text-white sm:p-7">
      <p className="text-xs font-bold uppercase tracking-widest text-ouro">Estoque próprio</p>
      <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Baixas de vendas por CSV</h1>
      <p className="mt-2 max-w-2xl text-sm text-slate-200">Confira o relatório antes de registrar. Itens Full não baixam estoque próprio. Esta tela ainda não lê os formatos originais dos canais nem sincroniza anúncios.</p>
      <Link href="/estoque/movimentacoes" className="mt-4 inline-flex min-h-11 items-center text-sm font-bold text-ouro underline">Ver saldo e movimentações</Link>
    </header>
    <ImportarVendasEstoque modelo={modeloCsvEstoque}/>
  </div>
}
