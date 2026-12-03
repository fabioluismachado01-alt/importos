import { getAuthContext } from '@/lib/auth'
import { hojeMentoria } from '@/lib/central/mentorias'
import { PedidosArquivoView } from '@/components/marketplaces/PedidosArquivoView'
export const metadata={title:'Prévia de pedidos por arquivo'}
export default async function Page(){
 await getAuthContext()
 return <div className="space-y-4 pb-6">
  <header className="rounded-3xl border-t-2 border-ouro bg-marinho p-5 text-white sm:p-7">
   <p className="text-xs font-bold uppercase tracking-widest text-ouro">Marketplaces · conferência local</p>
   <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Prévia de pedidos por arquivo</h1>
   <p className="mt-2 text-sm text-slate-200">Carregue o CSV no formato da Central e compare um pedido com o XML de saída. Os arquivos ficam no navegador. Não há sincronização nem movimentação.</p>
  </header>
  <PedidosArquivoView hoje={hojeMentoria().toISOString().slice(0,10)}/>
 </div>
}
