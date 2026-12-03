'use client'

// V-11: menu lateral único em 8 áreas, lido de src/lib/rotas.ts (layout aprovado em
// DECISOES.md: grupos recolhíveis, só o grupo da tela atual aberto). Mantém as funções
// do menu antigo: recolher no desktop (mesma chave do localStorage) e gaveta no celular.
import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { useState, useEffect, useRef, createContext, useContext, useCallback } from 'react'
import {
  LayoutDashboard, ShoppingBag, Landmark, Ship, ReceiptText, Package,
  GraduationCap, Settings, ChevronDown, PanelLeftClose, PanelLeftOpen, X, Search,
} from 'lucide-react'
import { AREAS, areasVisiveis, localizar, type AreaRota, type NomeIcone, type OpcoesMenu } from '@/lib/rotas'
import { cn } from '@/lib/utils'
import { usePaleta } from '@/components/busca/PaletaBusca'

export const ICONES: Record<NomeIcone, React.ElementType> = {
  comando: LayoutDashboard,
  vendas: ShoppingBag,
  financeiro: Landmark,
  importacao: Ship,
  fiscal: ReceiptText,
  estoque: Package,
  mentorias: GraduationCap,
  sistema: Settings,
}

const STORAGE_KEY = 'importos_sidebar_collapsed'

// Context para controlar abertura no celular (o botão fica no topo)
export const SidebarContext = createContext<{
  mobileOpen: boolean
  setMobileOpen: (v: boolean) => void
}>({ mobileOpen: false, setMobileOpen: () => {} })

export function useSidebar() { return useContext(SidebarContext) }

export function SidebarProvider({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  return (
    <SidebarContext.Provider value={{ mobileOpen, setMobileOpen }}>
      {children}
    </SidebarContext.Provider>
  )
}

const FOCO_ESCURO = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A227]'

function Marca({ compacta }: { compacta: boolean }) {
  return (
    <Link
      href="/comando"
      aria-label="Central do Importador: ir para o Comando"
      className={cn('flex items-center gap-2.5 rounded-lg', FOCO_ESCURO, compacta && 'justify-center')}
    >
      <Image src="/brand/simbolo-escuro.svg" alt="" width={34} height={34} priority className="shrink-0" />
      {!compacta && (
        <span className="min-w-0 leading-tight">
          <span className="block text-[15px] font-semibold text-white">Central do Importador</span>
          <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C9A227]">Namave</span>
        </span>
      )}
    </Link>
  )
}

export function AppSidebar({ dono = true, flags }: { dono?: boolean; flags?: OpcoesMenu['flags'] }) {
  const pathname = usePathname()
  const { mobileOpen, setMobileOpen } = useSidebar()
  const [collapsed, setCollapsed] = useState(false)
  const [abertas, setAbertas] = useState<string[]>([])
  const fecharRef = useRef<HTMLButtonElement>(null)

  const areaAtual = localizar(pathname).area?.id
  const areas = areasVisiveis({ dono, flags })

  useEffect(() => {
    if (localStorage.getItem(STORAGE_KEY) === 'true') setCollapsed(true)
  }, [])

  // Só o grupo da tela atual fica aberto quando a tela muda
  useEffect(() => { setAbertas(areaAtual ? [areaAtual] : []) }, [areaAtual])

  // Fecha a gaveta do celular ao mudar de rota
  useEffect(() => { setMobileOpen(false) }, [pathname, setMobileOpen])

  // Gaveta: Esc fecha, foco entra no botão de fechar
  useEffect(() => {
    if (!mobileOpen) return
    fecharRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMobileOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobileOpen, setMobileOpen])

  function toggleCollapsed() {
    const next = !collapsed
    setCollapsed(next)
    localStorage.setItem(STORAGE_KEY, String(next))
  }

  const alternar = useCallback((id: string, recolhido: boolean) => {
    if (recolhido) {
      setCollapsed(false)
      localStorage.setItem(STORAGE_KEY, 'false')
      setAbertas((prev) => (prev.includes(id) ? prev : [...prev, id]))
      return
    }
    setAbertas((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }, [])

  function itemAtivo(href: string) {
    return localizar(pathname).item?.href === href
  }

  function renderArea(area: AreaRota, recolhido: boolean) {
    const Icone = ICONES[area.icone]
    const atual = area.id === areaAtual
    const aberta = abertas.includes(area.id) && !recolhido
    const grupoId = `menu-grupo-${area.id}`

    if (area.desabilitada) {
      return (
        <li key={area.id}>
          <div
            aria-disabled="true"
            title={recolhido ? `${area.label}: ${area.desabilitada}` : undefined}
            className={cn(
              'flex min-h-10 items-center gap-3 rounded-[10px] px-3 text-sm text-[#8FA0B8] pointer-coarse:min-h-11',
              recolhido && 'justify-center px-2',
            )}
          >
            <Icone className="h-4 w-4 shrink-0" aria-hidden="true" />
            {recolhido ? <span className="sr-only">{area.label}: {area.desabilitada}</span> : (
              <>
                <span className="flex-1">{area.label}</span>
                <span className="text-[11px] font-medium">{area.desabilitada}</span>
              </>
            )}
          </div>
        </li>
      )
    }

    const itensMenu = area.itens.filter((i) => !i.soBusca)

    return (
      <li key={area.id}>
        <button
          type="button"
          onClick={() => alternar(area.id, recolhido)}
          aria-expanded={recolhido ? undefined : aberta}
          aria-controls={recolhido ? undefined : grupoId}
          title={recolhido ? area.label : undefined}
          className={cn(
            'flex min-h-10 w-full cursor-pointer items-center gap-3 rounded-[10px] px-3 text-left text-sm font-semibold transition-colors duration-150 pointer-coarse:min-h-11',
            FOCO_ESCURO,
            atual ? 'text-white' : 'text-[#C9D3E0] hover:bg-[#132B4D] hover:text-white',
            recolhido && 'justify-center px-2',
            recolhido && atual && 'bg-[#132B4D]',
          )}
        >
          <Icone className={cn('h-4 w-4 shrink-0', atual && 'text-[#C9A227]')} aria-hidden="true" />
          {recolhido ? <span className="sr-only">{area.label}</span> : (
            <>
              <span className="flex-1">{area.label}</span>
              <ChevronDown
                aria-hidden="true"
                className={cn(
                  'h-3.5 w-3.5 text-[#8FA0B8] transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none',
                  !aberta && '-rotate-90',
                )}
              />
            </>
          )}
        </button>
        {aberta && (
          <ul id={grupoId} className="mt-0.5 mb-1.5 ml-[21px] space-y-0.5 border-l border-[#1E3A5F] pl-2.5">
            {itensMenu.map((it) => {
              const ativo = itemAtivo(it.href)
              return (
                <li key={it.href}>
                  <Link
                    href={it.href}
                    aria-current={ativo ? 'page' : undefined}
                    className={cn(
                      'flex min-h-9 items-center rounded-[9px] px-2.5 text-[13px] transition-colors duration-150 pointer-coarse:min-h-11',
                      FOCO_ESCURO,
                      ativo
                        ? 'bg-[#C9A227] font-bold text-[#0B1F3A]'
                        : 'text-[#C9D3E0] hover:bg-[#132B4D] hover:text-white',
                    )}
                  >
                    {it.label}
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </li>
    )
  }

  function conteudo(modoGaveta: boolean) {
    const recolhido = collapsed && !modoGaveta
    return (
      <aside
        className={cn(
          'flex h-full flex-col bg-[#0B1F3A] text-white',
          modoGaveta ? 'w-[288px]' : recolhido ? 'w-[72px]' : 'w-[264px]',
        )}
      >
        <div className={cn('flex shrink-0 items-center gap-2 border-b border-[#132B4D] px-4 py-4', recolhido && 'justify-center px-2')}>
          <Marca compacta={recolhido} />
          {modoGaveta && (
            <button
              ref={fecharRef}
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Fechar menu"
              className={cn('ml-auto flex h-11 w-11 items-center justify-center rounded-[10px] text-[#C9D3E0] hover:bg-[#132B4D] hover:text-white', FOCO_ESCURO)}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>

        <nav aria-label="Menu principal" className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-3 py-3">
          <ul className="space-y-0.5">{areas.map((a) => renderArea(a, recolhido))}</ul>
        </nav>

        {!modoGaveta && (
          <div className="border-t border-[#132B4D] p-3">
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label={recolhido ? 'Expandir menu' : 'Recolher menu'}
              className={cn(
                'flex min-h-10 w-full cursor-pointer items-center gap-3 rounded-[10px] px-3 text-xs font-semibold text-[#8FA0B8] transition-colors duration-150 hover:bg-[#132B4D] hover:text-white',
                FOCO_ESCURO,
                recolhido && 'justify-center px-2',
              )}
            >
              {recolhido
                ? <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
                : <><PanelLeftClose className="h-4 w-4 shrink-0" aria-hidden="true" /><span>Recolher</span></>}
            </button>
          </div>
        )}
      </aside>
    )
  }

  return (
    <>
      {/* Desktop */}
      <div className="hidden h-full md:flex">{conteudo(false)}</div>

      {/* Celular: gaveta */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-[#061428]/60" onClick={() => setMobileOpen(false)} aria-hidden="true" />
          <div className="relative z-10 h-full transition-transform duration-[250ms] ease-[cubic-bezier(0.32,0.72,0,1)] starting:-translate-x-full motion-reduce:transition-none">
            {conteudo(true)}
          </div>
        </div>
      )}
    </>
  )
}

/** Barra inferior do celular: 3 áreas mais usadas + busca (o menu completo fica no topo). */
export function BarraInferior() {
  const pathname = usePathname()
  const { abrir } = usePaleta()
  const areaAtual = localizar(pathname).area?.id
  const atalhos = AREAS.filter((a) => ['comando', 'vendas', 'financeiro'].includes(a.id))
  const base = 'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#C9A227]'
  return (
    <nav
      aria-label="Atalhos"
      className="flex shrink-0 border-t border-[#132B4D] bg-[#0B1F3A] pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {atalhos.map((a) => {
        const Icone = ICONES[a.icone]
        const ativo = a.id === areaAtual
        return (
          <Link key={a.id} href={a.href} aria-current={ativo ? 'page' : undefined}
            className={cn(base, ativo ? 'text-[#C9A227]' : 'text-[#C9D3E0]')}>
            <Icone className="h-5 w-5" aria-hidden="true" />
            {a.label}
          </Link>
        )
      })}
      <button type="button" onClick={abrir} className={cn(base, 'cursor-pointer text-[#C9D3E0]')}>
        <Search className="h-5 w-5" aria-hidden="true" />
        Buscar
      </button>
    </nav>
  )
}
