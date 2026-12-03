'use client'

// V-15: PrivacidadeProvider + <Valor>/<Nome>/<Numero> + botão do topo.
// O nível fica no localStorage e num cookie; o (app)/layout lê o cookie e o servidor
// já renderiza mascarado (sem mostrar o número por um instante antes de esconder).
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import {
  COOKIE_PRIVACIDADE, STORAGE_PRIVACIDADE, ROTULO_NIVEL, MASCARA_NOME, MASCARA_VALOR,
  proximoNivel, ocultaNome, ocultaValor, ocultaTudo, mascararReais, type NivelPrivacidade,
} from '@/lib/privacidade'

interface Ctx {
  nivel: NivelPrivacidade
  definir: (n: NivelPrivacidade) => void
  ciclar: () => void
}

const PrivacidadeContext = createContext<Ctx>({ nivel: 0, definir: () => {}, ciclar: () => {} })

export function PrivacidadeProvider({ nivelInicial = 0, children }: { nivelInicial?: NivelPrivacidade; children: React.ReactNode }) {
  const [nivel, setNivel] = useState<NivelPrivacidade>(nivelInicial)

  const definir = useCallback((n: NivelPrivacidade) => {
    setNivel(n)
    try { localStorage.setItem(STORAGE_PRIVACIDADE, String(n)) } catch { /* modo privado */ }
    document.cookie = `${COOKIE_PRIVACIDADE}=${n}; path=/; max-age=31536000; samesite=lax`
  }, [])

  const ciclar = useCallback(() => {
    setNivel((atual) => {
      const n = proximoNivel(atual)
      try { localStorage.setItem(STORAGE_PRIVACIDADE, String(n)) } catch { /* modo privado */ }
      document.cookie = `${COOKIE_PRIVACIDADE}=${n}; path=/; max-age=31536000; samesite=lax`
      return n
    })
  }, [])

  // Atalho Ctrl+Shift+H (sem animação: ação de teclado repetida)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'h') {
        e.preventDefault()
        ciclar()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ciclar])

  const valor = useMemo(() => ({ nivel, definir, ciclar }), [nivel, definir, ciclar])
  return <PrivacidadeContext.Provider value={valor}>{children}</PrivacidadeContext.Provider>
}

export function usePrivacidade() {
  return useContext(PrivacidadeContext)
}

/** Valor em dinheiro: some a partir do nível 2. */
export function Valor({ children, mascara = MASCARA_VALOR }: { children: React.ReactNode; mascara?: string }) {
  const { nivel } = usePrivacidade()
  if (!ocultaValor(nivel)) return <>{children}</>
  return <span aria-label="valor oculto" translate="no">{mascara}</span>
}

/** Nome de cliente, produto ou aluno: some a partir do nível 1. */
export function Nome({ children, mascara = MASCARA_NOME }: { children: React.ReactNode; mascara?: string }) {
  const { nivel } = usePrivacidade()
  if (!ocultaNome(nivel)) return <>{children}</>
  return <span aria-label="nome oculto" translate="no">{mascara}</span>
}

/** Contagem ou percentual: só some no nível 3 ("tudo"). */
export function Numero({ children, mascara = '••' }: { children: React.ReactNode; mascara?: string }) {
  const { nivel } = usePrivacidade()
  if (!ocultaTudo(nivel)) return <>{children}</>
  return <span aria-label="número oculto" translate="no">{mascara}</span>
}

/** Frase com "R$ ..." no meio: a partir do nível 2 os valores viram máscara e o resto da frase fica. */
export function TextoComValor({ children }: { children: string }) {
  const { nivel } = usePrivacidade()
  if (!ocultaValor(nivel)) return <>{children}</>
  return <>{mascararReais(children)}</>
}

/** true quando os valores em R$ estão ocultos (nível 2 ou mais). */
export function useValorOculto() {
  return ocultaValor(usePrivacidade().nivel)
}

/**
 * Barra de gráfico: o tamanho entrega o valor, então a partir do nível 2 ela
 * fica achatada no mesmo tamanho para todas e listrada (sem informação).
 */
export function BarraPrivada({
  pct, eixo = 'x', className = '', style, ...resto
}: { pct: number; eixo?: 'x' | 'y' } & React.HTMLAttributes<HTMLDivElement>) {
  const oculto = useValorOculto()
  const tamanho = oculto ? '35%' : `${Math.max(0, Math.min(100, pct))}%`
  return (
    <div
      {...resto}
      data-privado={oculto ? '' : undefined}
      className={`${className} ${oculto ? 'barra-privada' : ''}`}
      style={{ ...style, ...(eixo === 'x' ? { width: tamanho } : { height: tamanho }), ...(oculto ? { background: undefined } : {}) }}
    />
  )
}

/** Botão do topo: mesmo ciclo de 4 níveis do botão do olho em Vendas. */
export function BotaoPrivacidade() {
  const { nivel, ciclar } = usePrivacidade()
  const ligado = nivel > 0
  const Icone = ligado ? EyeOff : Eye
  return (
    <button
      type="button"
      onClick={ciclar}
      aria-label={`Modo privacidade: ${ROTULO_NIVEL[nivel]}. Trocar (Ctrl+Shift+H)`}
      aria-pressed={ligado}
      title={`${ROTULO_NIVEL[nivel]} · Ctrl+Shift+H`}
      className={`flex h-11 cursor-pointer items-center gap-2 rounded-[10px] border px-3 text-[13px] font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B1F3A] ${
        ligado
          ? 'border-[#0B1F3A] bg-[#0B1F3A] text-white hover:bg-[#132B4D]'
          : 'border-[#8A8270] bg-white text-[#14202E] hover:bg-[#F6F3EC]'
      }`}
    >
      <Icone className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="hidden lg:inline">{ligado ? ROTULO_NIVEL[nivel] : 'Privacidade'}</span>
    </button>
  )
}
