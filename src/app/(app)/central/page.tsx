import { CentralOperacoesView } from '@/components/ferramentas/CentralOperacoesView'
import type { Metadata } from 'next'
import { BotaoLink } from '@/components/central/ui'

export const metadata: Metadata = {
  title: 'Central de Operações',
  description: 'Hub de controle operacional: ferramentas, câmbio ao vivo e checklist de importação.',
}

export default function CentralPage() {
  return <div className="space-y-4"><BotaoLink href="/importacao/operacoes">Abrir painel por operação</BotaoLink><CentralOperacoesView /></div>
}
