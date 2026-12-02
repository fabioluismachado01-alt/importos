import { AbasConfiguracao } from '@/components/layout/AbasConfiguracao'

// Telas que vinham de /config: mesmas abas, agora com as URLs novas.
export default function ConfigLayout({ children }: { children: React.ReactNode }) {
  return <AbasConfiguracao>{children}</AbasConfiguracao>
}
