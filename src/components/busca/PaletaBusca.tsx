'use client'

// V-18: paleta Ctrl+K com o índice de telas de src/lib/rotas.ts.
// Sem animação de abrir/fechar: é ação de teclado, repetida muitas vezes ao dia.
// Usa <dialog> nativo (foco preso, Esc fecha, fundo inerte) e o padrão combobox +
// listbox para leitor de tela.
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search, CornerDownLeft } from 'lucide-react'
import { buscarRotas, indiceRotas, type OpcoesMenu } from '@/lib/rotas'
import { ocultaNome, MASCARA_NOME } from '@/lib/privacidade'
import { usePrivacidade } from '@/components/privacidade/Privacidade'

export interface ResultadoPaleta {
  id: string
  grupo: string
  titulo: string
  detalhe?: string
  href: string
  sensivel?: 'titulo' | 'detalhe'
}

const PaletaContext = createContext<{ abrir: () => void }>({ abrir: () => {} })
export const usePaleta = () => useContext(PaletaContext)

/** Busca extra (produtos, pedidos) plugada pela V-19. */
export type BuscaExtra = (consulta: string) => Promise<ResultadoPaleta[]>

export function PaletaProvider({ children, buscaExtra, opcoes }: { children: React.ReactNode; buscaExtra?: BuscaExtra; opcoes?: OpcoesMenu }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const router = useRouter()
  const [aberta, setAberta] = useState(false)
  const [consulta, setConsulta] = useState('')
  const [ativo, setAtivo] = useState(0)
  const [extras, setExtras] = useState<ResultadoPaleta[]>([])
  const [buscando, setBuscando] = useState(false)
  const listaId = useId()
  const { nivel } = usePrivacidade()
  const dono = opcoes?.dono ?? true
  const mentorias = !!opcoes?.flags?.CENTRAL_MENTORIAS
  const indice = useMemo(() => indiceRotas({ dono, flags: { CENTRAL_MENTORIAS: mentorias } }), [dono, mentorias])

  const abrir = useCallback(() => {
    const d = dialogRef.current
    if (!d || d.open) return
    setConsulta('')
    setExtras([])
    setAtivo(0)
    d.showModal()
    setAberta(true)
    inputRef.current?.focus()
  }, [])

  const fechar = useCallback(() => { dialogRef.current?.close() }, [])

  // Ctrl+K / Cmd+K abre e fecha
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (dialogRef.current?.open) fechar()
        else abrir()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [abrir, fechar])

  // Busca no servidor (V-19), com espera curta para não chamar a cada tecla
  useEffect(() => {
    if (!buscaExtra || !aberta) return
    const q = consulta.trim()
    if (q.length < 2) { setExtras([]); setBuscando(false); return }
    let cancelado = false
    setBuscando(true)
    const t = setTimeout(() => {
      buscaExtra(q)
        .then((r) => { if (!cancelado) setExtras(r) })
        .catch(() => { if (!cancelado) setExtras([]) })
        .finally(() => { if (!cancelado) setBuscando(false) })
    }, 250)
    return () => { cancelado = true; clearTimeout(t) }
  }, [consulta, buscaExtra, aberta])

  const resultados: ResultadoPaleta[] = useMemo(() => {
    const telas = buscarRotas(consulta, indice).slice(0, 12).map((e) => ({
      id: `tela:${e.href}`, grupo: 'Telas', titulo: e.label, detalhe: e.descricao ? `${e.area} · ${e.descricao}` : e.area, href: e.href,
    }))
    // Modo privacidade: nome de produto some a partir do nível 1, como em Vendas
    const esconder = ocultaNome(nivel)
    const ext = extras.map((r) => !esconder || !r.sensivel ? r : { ...r, [r.sensivel]: MASCARA_NOME })
    return [...telas, ...ext]
  }, [consulta, extras, nivel, indice])

  useEffect(() => { setAtivo(0) }, [consulta])

  function ir(r: ResultadoPaleta | undefined) {
    if (!r) return
    fechar()
    router.push(r.href)
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setAtivo((i) => Math.min(i + 1, resultados.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAtivo((i) => Math.max(i - 1, 0)) }
    else if (e.key === 'Home') { e.preventDefault(); setAtivo(0) }
    else if (e.key === 'End') { e.preventDefault(); setAtivo(resultados.length - 1) }
    else if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); ir(resultados[ativo]) }
  }

  // Mantém o item ativo visível
  useEffect(() => {
    document.getElementById(`${listaId}-${ativo}`)?.scrollIntoView({ block: 'nearest' })
  }, [ativo, listaId])

  const grupos = resultados.reduce<{ grupo: string; itens: { r: ResultadoPaleta; i: number }[] }[]>((acc, r, i) => {
    const g = acc.find((x) => x.grupo === r.grupo)
    if (g) g.itens.push({ r, i })
    else acc.push({ grupo: r.grupo, itens: [{ r, i }] })
    return acc
  }, [])

  const ctx = useMemo(() => ({ abrir }), [abrir])

  return (
    <PaletaContext.Provider value={ctx}>
      {children}
      <dialog
        ref={dialogRef}
        aria-label="Buscar na Central"
        onClose={() => setAberta(false)}
        onClick={(e) => { if (e.target === dialogRef.current) fechar() }}
        className="ci-paleta backdrop:bg-[#061428]/55 m-0 mx-auto mt-[12vh] w-[min(640px,calc(100vw-24px))] max-w-none overflow-hidden rounded-2xl border border-[#E7E1D2] bg-white p-0 text-[#14202E] shadow-[0_24px_64px_rgba(6,20,40,0.35)]"
      >
        <div className="flex items-center gap-3 border-b border-[#E7E1D2] px-4">
          <Search className="h-5 w-5 shrink-0 text-[#5B6472]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={resultados.length > 0}
            aria-controls={listaId}
            aria-activedescendant={resultados.length ? `${listaId}-${ativo}` : undefined}
            aria-autocomplete="list"
            aria-label="Buscar tela, produto por SKU ou nome, ou pedido do Mercado Livre"
            autoComplete="off"
            spellCheck={false}
            placeholder="Buscar tela, SKU, produto ou nº do pedido…"
            value={consulta}
            onChange={(e) => setConsulta(e.target.value)}
            onKeyDown={onKeyDown}
            className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-[#5B6472]"
          />
          <kbd className="hidden rounded-md border border-[#8A8270] px-1.5 py-0.5 font-mono text-[11px] text-[#5B6472] sm:block">Esc</kbd>
        </div>

        <ul id={listaId} role="listbox" aria-label="Resultados" className="max-h-[min(60vh,440px)] overflow-y-auto overscroll-contain p-2">
          {grupos.map((g) => (
            <li key={g.grupo} role="presentation">
              <p className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#7A5E0C]" aria-hidden="true">{g.grupo}</p>
              <ul role="group" aria-label={g.grupo}>
                {g.itens.map(({ r, i }) => (
                  <li
                    key={r.id}
                    id={`${listaId}-${i}`}
                    role="option"
                    aria-selected={i === ativo}
                    onMouseMove={() => setAtivo(i)}
                    onClick={() => ir(r)}
                    className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] px-3 py-2 ${i === ativo ? 'bg-[#0B1F3A] text-white' : 'text-[#14202E]'}`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{r.titulo}</span>
                      {r.detalhe && (
                        <span className={`block truncate text-xs ${i === ativo ? 'text-[#C9D3E0]' : 'text-[#5B6472]'}`}>{r.detalhe}</span>
                      )}
                    </span>
                    {i === ativo && <CornerDownLeft className="h-4 w-4 shrink-0 text-[#C9A227]" aria-hidden="true" />}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>

        <p role="status" aria-live="polite" className="border-t border-[#E7E1D2] px-4 py-2.5 text-xs text-[#5B6472]">
          {buscando
            ? 'Procurando produtos e pedidos…'
            : resultados.length === 0
              ? `Nada encontrado para “${consulta.trim()}”. Tente o SKU, parte do nome ou o número do pedido.`
              : `${resultados.length} ${resultados.length === 1 ? 'resultado' : 'resultados'} · ↑↓ para escolher, Enter para abrir`}
        </p>
      </dialog>
    </PaletaContext.Provider>
  )
}

/** Campo de busca do topo (abre a paleta). */
export function BotaoBusca() {
  const { abrir } = usePaleta()
  return (
    <button
      type="button"
      onClick={abrir}
      aria-label="Buscar (Ctrl+K)"
      aria-keyshortcuts="Control+K"
      className="flex h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-[#8A8270] bg-[#FBFAF6] px-3 text-sm text-[#5B6472] transition-colors duration-150 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B1F3A] md:w-72 md:justify-start lg:w-80"
    >
      <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="hidden flex-1 truncate text-left md:block">Buscar tela, SKU ou pedido…</span>
      <kbd className="hidden rounded-md border border-[#8A8270] px-1.5 py-0.5 font-mono text-[11px] md:block">Ctrl&nbsp;K</kbd>
    </button>
  )
}
