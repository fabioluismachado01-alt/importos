import Link from 'next/link'
import { getAuthContext } from '@/lib/auth'
import { hojeBrasilia } from '@/lib/central/contas'
import { EstoqueMercadoLivre } from '@/components/estoque/EstoqueMercadoLivre'

export const metadata={title:'Baixas do Mercado Livre'}

export default async function Page() {
 await getAuthContext()
 return <div className="space-y-5 pb-6">
  <header className="rounded-3xl border-t-2 border-ouro bg-gradient-to-br from-marinho to-marinho-2 p-5 text-white sm:p-7">
   <p className="text-xs font-bold uppercase tracking-widest text-ouro">Estoque próprio · Mercado Livre</p>
   <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Baixas por pedido do Mercado Livre</h1>
   <p className="mt-2 max-w-2xl text-sm text-slate-200">Revise os pedidos já sincronizados. A Central só baixa após sua confirmação e deixa Full, logística indefinida e pedidos com ocorrência fora da gravação.</p>
   <Link href="/estoque/movimentacoes" className="mt-3 inline-flex min-h-11 items-center text-sm font-bold text-ouro underline">Ver movimentações e saldo</Link>
  </header>
  <EstoqueMercadoLivre hoje={hojeBrasilia()}/>
 </div>
}
