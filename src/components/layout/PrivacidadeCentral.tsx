'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { AREAS_CENTRAL, destinoAtivo } from '@/lib/central/navegacao'
import { estadoPrivacidade } from '@/lib/central/privacidade'
import { cn } from '@/lib/utils'

const KEY = 'central_privacidade_visual'
const EVENT = 'central-privacidade'
let fallback: boolean | null = null

function lerPreferencia() {
  if (fallback !== null) return fallback
  try { return localStorage.getItem(KEY) === '1' }
  catch { return false }
}

function atualizarPreferencia(ativo: boolean) {
  try {
    localStorage.setItem(KEY, ativo ? '1' : '0')
    fallback = null
  } catch {
    // Navegação restrita: mantém a opção enquanto este documento estiver aberto.
    fallback = ativo
  }
  window.dispatchEvent(new Event(EVENT))
}

function acompanharPreferencia(fn: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY || event.key === null) fn()
  }
  window.addEventListener('storage', onStorage)
  window.addEventListener(EVENT, fn)
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(EVENT, fn)
  }
}

const duranteHidratacao = () => null

export function usePrivacidadeCentral() {
  return estadoPrivacidade(useSyncExternalStore(acompanharPreferencia, lerPreferencia, duranteHidratacao))
}

export function AlternarPrivacidade() {
  const estado = usePrivacidadeCentral()
  const ativo = estado === 'privado'
  const Icon = ativo ? EyeOff : Eye
  return (
    <button type="button" aria-label="Modo privacidade" aria-pressed={ativo} disabled={estado === 'carregando'}
      title={ativo ? 'Mostrar dados da operação' : 'Ocultar dados da operação'}
      onClick={() => atualizarPreferencia(!ativo)}
      className={cn('flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-lg px-2 text-marinho hover:bg-slate-100',
        ativo && 'bg-ouro-claro hover:bg-ouro-claro')}>
      <Icon size={18} aria-hidden />
      <span className="hidden text-xs font-semibold lg:inline">Privacidade</span>
    </button>
  )
}

export function ConteudoPrivado({ children }: { children: React.ReactNode }) {
  const estado = usePrivacidadeCentral()
  const pathname = usePathname()
  if (estado === 'carregando') {
    return <><p role="status" className="p-4 text-sm text-slate-600">Preparando a tela…</p><noscript>Ative o JavaScript para acessar a Central do Importador.</noscript></>
  }
  if (estado === 'normal') return children

  const ativo = destinoAtivo(pathname)
  const area = AREAS_CENTRAL.find(a => a.id === ativo?.areaId)
  const atalhos = (area?.destinos ?? []).filter(d => d.href !== ativo?.href)
  return (
    <section aria-labelledby="privacidade-titulo" className="mx-auto mt-4 max-w-3xl rounded-2xl border border-[#E7E1D2] bg-white p-5 md:mt-10 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="rounded-full bg-ouro-claro px-3 py-1 text-xs font-bold text-marinho">Modo privacidade</span>
        <ShieldCheck size={24} className="text-marinho" aria-hidden />
      </div>
      <h1 id="privacidade-titulo" className="mt-4 text-2xl font-bold text-marinho">{ativo?.label ?? 'Central do Importador'}</h1>
      <p className="mt-2 text-sm text-slate-700">Os dados desta tela estão ocultos. O menu e a busca continuam disponíveis.</p>
      <p className="mt-1 text-sm text-slate-700">Use o botão de privacidade no topo para voltar à tela completa.</p>
      {atalhos.length > 0 && (
        <div className="mt-6">
          <h2 className="text-sm font-bold text-marinho">Nesta área</h2>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {atalhos.map(d => <li key={d.href}><Link href={d.href}
              className="flex min-h-11 items-center rounded-lg border border-slate-300 px-3 text-sm text-marinho hover:bg-ouro-claro">{d.label}</Link></li>)}
          </ul>
        </div>
      )}
    </section>
  )
}
