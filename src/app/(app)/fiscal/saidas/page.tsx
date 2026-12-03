import { getAuthContext } from '@/lib/auth'
import { SaidaMarketplaceXml } from '@/components/fiscal/SaidaMarketplaceXml'
export const metadata={title:'Conferência de notas de saída'}
export default async function Page(){
 await getAuthContext()
 return <div className="space-y-4 pb-6">
  <header className="rounded-3xl border-t-2 border-ouro bg-gradient-to-br from-marinho to-marinho-2 p-5 text-white sm:p-7">
   <p className="text-xs font-bold uppercase tracking-widest text-ouro">Fiscal · Marketplaces</p>
   <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Conferir NF-e de saída</h1>
   <p className="mt-2 max-w-2xl text-sm text-slate-200">Compare o XML nacional da plataforma com o pedido e o valor bruto da venda. Ainda não é uma integração com os canais.</p>
  </header>
  <SaidaMarketplaceXml/>
 </div>
}
