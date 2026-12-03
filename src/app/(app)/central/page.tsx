import Link from 'next/link'
import { CentralOperacoesView } from '@/components/ferramentas/CentralOperacoesView'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Central de Operações',
  description: 'Hub de controle operacional: ferramentas, câmbio ao vivo e checklist de importação.',
}

export default function CentralPage() {
  return <div className="space-y-4"><Link href="/importacao/operacoes" className="inline-block rounded-lg border border-[#E7E1D2] bg-white px-3 py-2 text-sm font-bold text-marinho">Abrir painel por operação</Link><CentralOperacoesView /></div>
}
