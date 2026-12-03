import { getAuthContext } from '@/lib/auth'
import { DuimpRascunho } from '@/components/fiscal/DuimpRascunho'
import { CabecalhoTela } from '@/components/central/ui'
export const metadata={title:'Rascunho de entrada da importação'}
export default async function Page(){
 await getAuthContext()
 return <div className="space-y-5 pb-6">
  <CabecalhoTela area="Fiscal · Importação" titulo="Rascunho de NF-e de importação" descricao="Transcreva os dados básicos da DUIMP para conferência. A tela não consulta o Siscomex, não calcula tributos, não emite XML nem transmite para a SEFAZ. Os dados ficam nesta aba; o download gera uma cópia local sem valor fiscal." />
  <DuimpRascunho/>
 </div>
}
