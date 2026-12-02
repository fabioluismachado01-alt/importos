'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Boxes, ChevronDown, Compass, GraduationCap, LayoutDashboard, PanelLeftClose,
  PanelLeftOpen, ReceiptText, Settings, ShoppingBag, Wallet, X,
} from 'lucide-react'
import { createContext, useContext, useEffect, useState } from 'react'
import { AREAS_CENTRAL, destinoAtivo } from '@/lib/central/navegacao'
import { cn } from '@/lib/utils'

const ICONS = {
  comando: LayoutDashboard, vendas: ShoppingBag, financeiro: Wallet, importacao: Compass,
  fiscal: ReceiptText, estoque: Boxes, mentorias: GraduationCap, sistema: Settings,
}
const STORAGE_KEY = 'importos_sidebar_collapsed'

export const SidebarContext = createContext<{ mobileOpen: boolean; setMobileOpen: (v: boolean) => void }>({
  mobileOpen: false, setMobileOpen: () => {},
})

export function useSidebar() { return useContext(SidebarContext) }

export function SidebarProvider({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  return <SidebarContext.Provider value={{ mobileOpen, setMobileOpen }}>{children}</SidebarContext.Provider>
}

export function AppSidebar() {
  const pathname = usePathname()
  const active = destinoAtivo(pathname)
  const { mobileOpen, setMobileOpen } = useSidebar()
  const [collapsed, setCollapsed] = useState(false)
  const [group, setGroup] = useState<{ path: string; id?: string }>({ path: '' })
  const expanded = group.path === pathname ? group.id : active?.areaId

  useEffect(() => { setCollapsed(localStorage.getItem(STORAGE_KEY) === 'true') }, [])
  useEffect(() => { setMobileOpen(false) }, [pathname, setMobileOpen])
  useEffect(() => {
    if (!mobileOpen) return
    function fechar(event: KeyboardEvent) {
      if (event.key === 'Escape') setMobileOpen(false)
    }
    window.addEventListener('keydown', fechar)
    return () => window.removeEventListener('keydown', fechar)
  }, [mobileOpen, setMobileOpen])

  function updateCollapsed(value: boolean) {
    setCollapsed(value)
    localStorage.setItem(STORAGE_KEY, String(value))
  }

  function renderMenu(mobile: boolean) {
    const compacto = collapsed && !mobile
    return (
      <aside className={cn('flex h-full min-h-0 shrink-0 flex-col bg-marinho text-white', compacto ? 'w-16' : 'w-64')}>
        <div className="flex min-h-20 items-center justify-between border-b border-white/10 px-3">
          <Link href="/dashboard" aria-label="Central do Importador: ir ao painel" className="flex min-h-11 flex-1 items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={compacto ? 'w-8' : 'w-40'} alt="" src={compacto ? '/brand/simbolo-escuro.svg' : '/brand/logo-horizontal-escuro.svg'} />
          </Link>
          {mobile && <button type="button" aria-label="Fechar menu" className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-white/10" onClick={() => setMobileOpen(false)}><X size={18} /></button>}
        </div>
        <nav id={mobile ? 'central-menu-mobile' : 'central-menu-desktop'} aria-label="Áreas da Central" className="flex-1 overflow-y-auto p-2">
          {AREAS_CENTRAL.map(area => {
            const Icon = ICONS[area.id as keyof typeof ICONS]
            const selected = area.id === active?.areaId
            const open = expanded === area.id && !compacto
            const id = (mobile ? 'mobile-' : 'desktop-') + area.id
            const row = cn('flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm font-semibold', compacto && 'justify-center', selected ? 'bg-ouro text-marinho' : 'text-slate-200 hover:bg-white/10')
            if (!area.destinos.length) return (
              <div key={area.id} title="Mentorias: em preparação" className={cn(row, 'text-slate-400 hover:bg-transparent')}>
                <Icon size={18} aria-hidden />
                {compacto ? <span className="sr-only">Mentorias em preparação</span> : <><span>Mentorias</span><span className="ml-auto text-[11px]">Em preparação</span></>}
              </div>
            )
            if (area.destinos.length === 1) return (
              <Link key={area.id} href={area.destinos[0].href} title={area.label} aria-current={selected ? 'page' : undefined} className={row} onClick={() => mobile && setMobileOpen(false)}>
                <Icon size={18} aria-hidden /><span className={compacto ? 'sr-only' : ''}>{area.label}</span>
              </Link>
            )
            return (
              <div key={area.id} className="mb-1">
                <button type="button" title={area.label} aria-expanded={open} aria-controls={id}
                  className={row} onClick={() => {
                    if (compacto) updateCollapsed(false)
                    setGroup({ path: pathname, id: open ? undefined : area.id })
                  }}>
                  <Icon size={18} aria-hidden />
                  <span className={compacto ? 'sr-only' : 'flex-1'}>{area.label}</span>
                  {!compacto && <ChevronDown size={14} className={cn('transition-transform', open && 'rotate-180')} aria-hidden />}
                </button>
                <ul id={id} hidden={!open} className="ml-4 border-l border-white/15 pl-2">
                  {area.destinos.map(d => (
                    <li key={d.href}><Link href={d.href} aria-current={active?.href === d.href ? 'page' : undefined}
                      onClick={() => mobile && setMobileOpen(false)}
                      className={cn('flex min-h-11 items-center rounded-lg px-2 text-xs', active?.href === d.href ? 'font-bold text-ouro' : 'text-slate-200 hover:bg-white/10')}>
                      {d.label}
                    </Link></li>
                  ))}
                </ul>
              </div>
            )
          })}
        </nav>
        {!mobile && <button type="button" aria-label={compacto ? 'Expandir menu' : 'Recolher menu'} onClick={() => updateCollapsed(!compacto)}
          className={cn('m-2 flex min-h-11 items-center gap-2 rounded-lg px-2 text-xs text-slate-200 hover:bg-white/10', compacto && 'justify-center')}>
          {compacto ? <PanelLeftOpen size={17} /> : <><PanelLeftClose size={17} /> Recolher menu</>}
        </button>}
      </aside>
    )
  }

  return <>
    <div className="hidden h-full md:flex">{renderMenu(false)}</div>
    {mobileOpen && <div className="fixed inset-0 z-50 flex md:hidden">
      <button type="button" tabIndex={-1} aria-label="Fechar menu" className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
      <div className="relative h-full">{renderMenu(true)}</div>
    </div>}
  </>
}
