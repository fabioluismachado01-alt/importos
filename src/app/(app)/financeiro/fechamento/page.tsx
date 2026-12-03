import { getAuthContext } from '@/lib/auth'
import { hojeBrasilia } from '@/lib/central/contas'
import { Aviso, CabecalhoTela } from '@/components/central/ui'

export const metadata = { title: 'Fechamento para a contabilidade' }

export default async function FechamentoCentralPage() {
  await getAuthContext()
  return <div className="max-w-3xl space-y-5">
    <CabecalhoTela area="Financeiro" titulo="Fechamento para a contabilidade" descricao="Baixe um rascunho por mês para conferir com os extratos, o Tiny e o plano de contas. Nada é enviado automaticamente." />
    <form action="/api/financeiro/fechamento" method="get" className="flex flex-wrap items-end gap-4 rounded-[14px] border border-[#E7E1D2] bg-white p-5">
      <label className="text-sm font-semibold text-[#0B1F3A]">Mês de referência
        <input type="month" name="mes" defaultValue={hojeBrasilia().slice(0, 7)} required className="num mt-1 block min-h-11 rounded-[10px] border border-[#8A8270] bg-white px-3 text-sm" />
      </label>
      <button type="submit" className="min-h-11 rounded-[10px] bg-[#0B1F3A] px-4 text-sm font-semibold text-white hover:bg-[#132B4D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B1F3A]">Baixar rascunho Excel</button>
    </form>
    <Aviso>O Excel traz os movimentos lançados na Central. Ainda é preciso complementar documentos, faturas, estoque, tarifas e códigos contábeis.</Aviso>
  </div>
}
