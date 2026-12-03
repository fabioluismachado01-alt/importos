import { hojeBrasilia } from '@/lib/central/contas'
import { getAuthContext } from '@/lib/auth'
import { RepassesArquivoView } from '@/components/marketplaces/RepassesArquivoView'

export const metadata = { title: 'Conferência de repasses | Central do Importador' }

export default async function RepassesPage() {
  await getAuthContext()
  return <div className="space-y-4 pb-6">
    <header className="rounded-2xl border-t-2 border-ouro bg-gradient-to-br from-marinho to-marinho-2 p-5 text-white sm:p-7">
      <p className="text-xs font-bold uppercase tracking-widest text-ouro">Marketplaces · Conferência local</p>
      <h1 className="mt-1 text-2xl font-black sm:text-3xl">Conferência de repasses</h1>
      <p className="mt-2 text-sm text-slate-200">Compare o líquido previsto com o recebido e veja o que explica o valor de cada pedido.</p>
    </header>
    <RepassesArquivoView hoje={hojeBrasilia()} />
  </div>
}
