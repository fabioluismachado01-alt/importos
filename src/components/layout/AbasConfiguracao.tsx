'use client'

// V-08: as abas de src/app/(app)/config/layout.tsx não acompanham a reexportação
// (ARQUITETURA.md 3.1). As 4 telas de configuração agora moram em áreas diferentes,
// então as abas são recriadas aqui e usadas pelo layout do grupo (config) de cada área.
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const ABAS = [
  { href: '/fiscal/configuracao', label: 'Tributário' },
  { href: '/financeiro/despesas-fixas', label: 'Despesas fixas' },
  { href: '/sistema/canais', label: 'Canais de venda' },
  { href: '/financeiro/socios', label: 'Retirada dos sócios' },
]

export function AbasConfiguracao({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#14202E]">Configurações</h1>
        <p className="mt-0.5 text-sm text-[#5B6472]">Dados fiscais, despesas fixas, canais e distribuição do lucro</p>
      </div>
      <nav aria-label="Configurações" className="-mx-1 flex gap-1 overflow-x-auto border-b border-[#E7E1D2] px-1">
        {ABAS.map((aba) => {
          const ativa = pathname === aba.href
          return (
            <Link
              key={aba.href}
              href={aba.href}
              aria-current={ativa ? 'page' : undefined}
              className={`-mb-px flex min-h-11 items-center whitespace-nowrap border-b-2 px-4 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B1F3A] ${
                ativa ? 'border-[#0B1F3A] text-[#0B1F3A]' : 'border-transparent text-[#5B6472] hover:text-[#14202E] hover:underline'
              }`}
            >
              {aba.label}
            </Link>
          )
        })}
      </nav>
      {children}
    </div>
  )
}
