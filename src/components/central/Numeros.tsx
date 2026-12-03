'use client'

// Integração · números da Central (JetBrains Mono, dígitos tabulares).
// - Dinheiro/Quantidade respeitam o modo privacidade da 1B (Valor = nível 2+, Numero = nível 3).
// - `animar="chave"`: conta de 0 até o valor em 400 ms só na primeira vez que aquela
//   chave aparece na sessão da aba. Troca de filtro, refresh do servidor ou volta para
//   a tela mostram o valor direto. Com prefers-reduced-motion não anima.
// - Dinheiro em tela estreita (< 400 px) usa o formato compacto ("R$ 2,13 mi").
import { useEffect, useState } from 'react'
import { primeiraPinturaVisual } from '@/lib/central/movimento-visual'
import { usePrivacidade } from '@/components/privacidade/Privacidade'
import { MASCARA_VALOR, ocultaTudo, ocultaValor } from '@/lib/privacidade'

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const BRL_COMPACTO = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 2 })
const INTEIRO = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })

export const formatarBRL = (v: number) => BRL.format(v)
export const formatarBRLCompacto = (v: number) => BRL_COMPACTO.format(v)

const DURACAO = 400

/** A primeira pintura reduzida, o HTML do servidor e as revisitas exibem o valor final. */
function useContagem(alvo: number, chave?: string) {
  const [quadroAtual, setQuadroAtual] = useState<{ alvo:number; progresso:number } | null>(null)
  useEffect(() => {
    if (!chave) return
    let quadro = requestAnimationFrame(inicio => {
      if (!primeiraPinturaVisual('numero:'+chave)) { setQuadroAtual(null); return }
      const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)')
      if (reduzir.matches) return
      const passo = (t:number) => {
        const p = Math.min(1, (t - inicio) / DURACAO)
        if (reduzir.matches || p >= 1) { setQuadroAtual(null); return }
        setQuadroAtual({ alvo, progresso:p })
        quadro = requestAnimationFrame(passo)
      }
      passo(inicio)
    })
    return () => cancelAnimationFrame(quadro)
  }, [alvo, chave])
  if (!quadroAtual || alvo !== quadroAtual.alvo) return alvo
  return alvo * (1 - Math.pow(1 - quadroAtual.progresso, 3))
}

interface DinheiroProps {
  /** Valor em reais. */
  valor?: number
  /** Ou em centavos (string aceita bigint convertido com toString()). */
  centavos?: number | string | bigint
  animar?: string
  /** auto = compacto abaixo de 400 px; sempre/nunca forçam. */
  compacto?: 'auto' | 'sempre' | 'nunca'
  className?: string
}

export function Dinheiro({ valor, centavos, animar, compacto = 'auto', className = '' }: DinheiroProps) {
  const { nivel } = usePrivacidade()
  const alvo = valor ?? Number(centavos ?? 0) / 100
  const mostrado = useContagem(alvo, animar)
  if (ocultaValor(nivel)) return <span className={`num ${className}`} aria-label="valor oculto" translate="no">{MASCARA_VALOR}</span>
  const cheio = BRL.format(mostrado)
  const curto = BRL_COMPACTO.format(mostrado)
  const final = BRL.format(alvo)
  return (
    <span className={`num ${className}`} translate="no">
      <span className="sr-only">{final}</span>
      {compacto === 'sempre' ? <span aria-hidden="true">{curto}</span>
        : compacto === 'nunca' ? <span aria-hidden="true">{cheio}</span>
        : <>
            <span aria-hidden="true" className="max-[400px]:hidden">{cheio}</span>
            <span aria-hidden="true" className="hidden max-[400px]:inline">{curto}</span>
          </>}
    </span>
  )
}

/** Contagem (unidades, pedidos). Some só no nível 3 da privacidade. */
export function Quantidade({ valor, animar, sufixo, className = '' }: { valor: number; animar?: string; sufixo?: string; className?: string }) {
  const { nivel } = usePrivacidade()
  const mostrado = useContagem(valor, animar)
  if (ocultaTudo(nivel)) return <span className={`num ${className}`} aria-label="número oculto">••</span>
  return (
    <span className={`num ${className}`}>
      <span className="sr-only">{INTEIRO.format(valor)}{sufixo ? ' ' + sufixo : ''}</span>
      <span aria-hidden="true">{INTEIRO.format(Math.round(mostrado))}{sufixo ? ' ' + sufixo : ''}</span>
    </span>
  )
}
