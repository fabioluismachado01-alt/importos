import { getAuthContext } from '@/lib/auth'
import { hojeBrasilia } from '@/lib/central/contas'

export const metadata = { title: 'Fechamento para a contabilidade' }

export default async function FechamentoCentralPage() {
  await getAuthContext()
  return <div className="max-w-3xl space-y-5">
    <header>
      <p className="text-xs font-bold uppercase tracking-widest text-[#7A5E0C]">Financeiro</p>
      <h1 className="mt-1 text-2xl font-bold text-marinho sm:text-3xl">Fechamento para a contabilidade</h1>
      <p className="mt-1 text-sm text-slate-700">Baixe um rascunho por mês para conferir com os extratos, o Tiny e o plano de contas. Nada é enviado automaticamente.</p>
    </header>
    <form action="/api/financeiro/fechamento" method="get" className="flex flex-wrap items-end gap-4 rounded-2xl border border-[#E7E1D2] bg-white p-5">
      <label className="text-sm font-bold text-marinho">Mês de referência
        <input type="month" name="mes" defaultValue={hojeBrasilia().slice(0, 7)} required className="mt-1 block min-h-11 rounded-lg border border-slate-400 px-3 text-sm" />
      </label>
      <button type="submit" className="min-h-11 rounded-lg bg-marinho px-4 text-sm font-bold text-white">Baixar rascunho Excel</button>
    </form>
    <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">O Excel traz movimentos lançados na Central. Ainda é preciso complementar documentos, faturas, estoque, tarifas e códigos contábeis.</p>
  </div>
}
