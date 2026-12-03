'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

interface Props {
  title: string
  subtitle?: string
}

export function PageTitle({ title, subtitle }: Props) {
  const [target, setTarget] = useState<Element | null>(null)

  useEffect(() => {
    let frame = 0
    const tryFind = () => {
      try {
        const el = document.getElementById('topbar-breadcrumb')
        if (el) { setTarget(el); return }
        frame = requestAnimationFrame(tryFind)
      } catch { /* SSR safety */ }
    }
    tryFind()
    return () => cancelAnimationFrame(frame)
  }, [])

  if (!target) return null

  return createPortal(
    <div className="flex min-w-0 items-baseline gap-2 leading-tight">
      <span className="min-w-0 truncate text-sm font-black text-slate-800" title={title}>{title}</span>
      {subtitle && <span className="hidden min-w-0 truncate text-[10px] text-slate-500 sm:block" title={subtitle}>{subtitle}</span>}
    </div>,
    target,
  )
}
