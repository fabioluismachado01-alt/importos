'use client'

import { useState, useEffect, useCallback } from 'react'
import { DollarSign, RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'

export function DashboardUsd() {
  const [rate, setRate]       = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState(false)
  const [time, setTime]       = useState('')

  const fetch_ = useCallback(async () => {
    setLoading(true); setError(false)
    try {
      const res  = await fetch('https://economia.awesomeapi.com.br/last/USD-BRL')
      const data = await res.json()
      setRate(parseFloat(data.USDBRL.bid).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }))
      setTime(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }))
    } catch { setError(true) }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { fetch_(); const t = setInterval(fetch_, 60_000); return () => clearInterval(t) }, [fetch_])

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm px-5 py-4 flex items-center gap-3">
      <div className="w-9 h-9 bg-ouro-claro rounded-xl flex items-center justify-center shrink-0" aria-hidden="true">
        <DollarSign className="w-4 h-4 text-[#7A5E0C]" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[11px] font-bold text-[#5B6472] uppercase tracking-[0.1em]">Dólar comercial</p>
        {loading
          ? <p className="text-base font-black text-slate-300 font-mono animate-pulse">Carregando…</p>
          : error
            ? <p className="text-sm font-bold text-[#B42318]">Indisponível</p>
            : <p className="text-lg font-black text-slate-900 font-mono tabular-nums">{rate}</p>
        }
      </div>
      <div className="flex flex-col items-end gap-1 shrink-0">
        <button type="button" onClick={fetch_} aria-label="Atualizar cotação do dólar" className="text-slate-400 hover:text-[#0B1F3A] transition-colors">
          <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
        </button>
        {time && !loading && <span className="text-[7px] text-slate-300 font-bold">{time}</span>}
      </div>
    </div>
  )
}
