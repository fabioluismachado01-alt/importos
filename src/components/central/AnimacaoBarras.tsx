'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { primeiraPinturaVisual } from '@/lib/central/movimento-visual'

/** Anima só as barras presentes na primeira entrada do gráfico nesta aba. */
export function AnimacaoBarras({ idAnimacao, className, children }: { idAnimacao:string; className?:string; children:ReactNode }) {
  const raiz = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let barras: HTMLElement[] = []
    const quadro = requestAnimationFrame(() => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !primeiraPinturaVisual('barras:'+idAnimacao)) return
      const painel = raiz.current
      if (!painel) return
      barras = Array.from(painel.querySelectorAll<HTMLElement>('.ci-cresce-x, .ci-cresce-y'))
      for (const barra of barras) barra.setAttribute('data-animar-barra', '')
    })
    return () => {
      cancelAnimationFrame(quadro)
      for (const barra of barras) barra.removeAttribute('data-animar-barra')
    }
  }, [idAnimacao])
  return <div ref={raiz} className={className}>{children}</div>
}
