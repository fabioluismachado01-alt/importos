'use client'

// Cabeçalho claro (layout aprovado): área atual em ouro-texto, título da tela,
// ações à direita. O título vem do PageTitle (portal em #topbar-breadcrumb) e,
// se a tela não tiver PageTitle, do nome do item em src/lib/rotas.ts.
import { Menu, LogOut } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { logoutAction } from '@/actions/auth'
import { localizar } from '@/lib/rotas'
import { useSidebar } from './AppSidebar'

interface AppTopbarProps {
  user: {
    id: string
    email: string
    nome: string
    role: string
  }
  /** Ações extras do topo (busca, privacidade). */
  acoes?: React.ReactNode
}

const FOCO = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B1F3A]'

export function AppTopbar({ user, acoes }: AppTopbarProps) {
  const { setMobileOpen } = useSidebar()
  const pathname = usePathname()
  const { area, item } = localizar(pathname)

  const initials = user.nome
    ? user.nome.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()
    : user.email.slice(0, 2).toUpperCase()

  return (
    <header className="flex h-16 shrink-0 items-center gap-1.5 border-b border-[#E7E1D2] bg-white px-3 sm:gap-3 md:px-6">
      <button
        type="button"
        aria-label="Abrir menu"
        className={`flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[10px] text-[#14202E] hover:bg-[#F6F3EC] md:hidden ${FOCO}`}
        onClick={() => setMobileOpen(true)}
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>

      <div className="min-w-0 flex-1">
        <p className="truncate text-[11px] font-bold uppercase tracking-[0.14em] text-[#7A5E0C]">
          {area ? area.label : 'Central do Importador'}
        </p>
        {/* PageTitle escreve aqui; se ficar vazio, aparece o nome da tela do menu */}
        <div id="topbar-breadcrumb" className="min-w-0 max-w-full peer empty:hidden" />
        <p className="hidden truncate text-sm font-semibold text-[#14202E] peer-empty:block">
          {item?.label ?? ''}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-0.5 sm:gap-2">
        {acoes}

        <div className="relative group">
          <button
            type="button"
            aria-label={`Conta de ${user.nome || user.email}`}
            aria-haspopup="true"
            className={`flex h-11 cursor-pointer items-center gap-2 rounded-[10px] px-1.5 hover:bg-[#F6F3EC] ${FOCO}`}
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0B1F3A] text-xs font-bold text-[#C9A227]" aria-hidden="true">
              {initials}
            </span>
          </button>
          <div className="invisible absolute right-0 top-full z-50 mt-1 w-56 rounded-[12px] border border-[#E7E1D2] bg-white p-1 opacity-0 shadow-lg transition-opacity duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
            <div className="mb-1 border-b border-[#EFE9DA] px-3 py-2">
              <p className="truncate text-xs font-bold text-[#14202E]">{user.nome}</p>
              <p className="truncate text-xs text-[#5B6472]">{user.email}</p>
            </div>
            <form action={logoutAction}>
              <button
                type="submit"
                className={`flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-[8px] px-3 text-left text-[13px] font-semibold text-[#B42318] hover:bg-[#FDECEA] ${FOCO}`}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sair da conta
              </button>
            </form>
          </div>
        </div>
      </div>
    </header>
  )
}
