'use client'

import Link from 'next/link'
import { Search, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { buscarDestinosCentral } from '@/lib/central/navegacao'

export function BuscaCentral() {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [termo, setTermo] = useState('')
  const resultados = buscarDestinosCentral(termo)
  function abrir() {
    if (dialog.current?.open) return
    setTermo('')
    dialog.current?.showModal()
    input.current?.focus()
  }

  useEffect(() => {
    function atalho(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        abrir()
      }
    }
    document.addEventListener('keydown', atalho)
    return () => document.removeEventListener('keydown', atalho)
  }, [])

  return <>
    <button type="button" onClick={abrir} aria-label="Buscar telas" title="Buscar telas (Ctrl+K)" className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-marinho hover:bg-slate-100">
      <Search size={18} aria-hidden /><span className="hidden text-xs font-semibold sm:inline">Buscar</span>
      <kbd className="hidden rounded border border-slate-300 px-1 text-[11px] md:inline">Ctrl K</kbd>
    </button>
    <dialog ref={dialog} aria-labelledby="central-busca-titulo" className="fixed top-[12vh] mx-auto my-0 w-[min(92vw,35rem)] max-h-[75dvh] rounded-2xl border border-slate-200 bg-white p-0 text-marinho shadow-2xl backdrop:bg-slate-950/55">
      <div className="flex items-center justify-between px-4 pt-2">
        <h2 id="central-busca-titulo" className="font-bold">Buscar telas</h2>
        <button type="button" aria-label="Fechar busca" className="grid size-11 place-items-center rounded-lg hover:bg-slate-100" onClick={() => dialog.current?.close()}><X size={18} /></button>
      </div>
      <div className="p-4 pt-1">
        <input ref={input} aria-label="Nome da tela ou área" placeholder="Ex.: Mercado Livre, precificação, estoque"
          value={termo} onChange={e => setTermo(e.target.value)} className="min-h-11 w-full rounded-lg border border-slate-500 px-3 text-sm"
          onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); dialog.current?.querySelector('a')?.focus() } }} />
        <ul className="mt-3 max-h-[48dvh] overflow-y-auto">
          {resultados.map(item => <li key={item.href}><Link href={item.href} onClick={() => dialog.current?.close()}
            className="flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 text-sm hover:bg-ouro-claro focus:bg-ouro-claro">
            <span className="font-semibold">{item.label}</span><span className="text-xs text-slate-600">{item.area}</span>
          </Link></li>)}
        </ul>
        {resultados.length === 0 && <p role="status" className="px-3 pt-2 text-sm text-slate-600">Nenhuma tela encontrada.</p>}
      </div>
    </dialog>
  </>
}
