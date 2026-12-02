'use client'

import { useRef, useState } from 'react'
import { lerExtratoOfx, type LinhaOfx } from '@/lib/central/ofx'
import { sugerirConciliacaoOfx, type ParcelaConciliavel } from '@/lib/central/conciliar-ofx'

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

function dataBr(dia: string) {
  return dia.split('-').reverse().join('/')
}

export function PreviaOfx({ parcelas, limiteAtingido }: { parcelas: ParcelaConciliavel[]; limiteAtingido: boolean }) {
  const [linhas, setLinhas] = useState<LinhaOfx[] | null>(null)
  const [erro, setErro] = useState('')
  const [nome, setNome] = useState('')
  const [processando, setProcessando] = useState(false)
  const ultima = useRef(0)
  const previa = linhas ? sugerirConciliacaoOfx(linhas, parcelas) : null

  async function carregar(arquivo?: File) {
    const solicitacao = ++ultima.current
    setLinhas(null)
    setErro('')
    setNome('')
    setProcessando(Boolean(arquivo))
    if (!arquivo) return
    try {
      if (arquivo.size > 10_000_000) throw new Error('O limite é 10 MB por arquivo.')
      const bytes = await arquivo.arrayBuffer()
      const utf8 = new TextDecoder('utf-8').decode(bytes)
      const texto = utf8.includes('\uFFFD') ? new TextDecoder('windows-1252').decode(bytes) : utf8
      const achadas = lerExtratoOfx(texto)
      if (solicitacao === ultima.current) {
        setLinhas(achadas)
        setNome(arquivo.name)
      }
    } catch (e) {
      if (solicitacao === ultima.current) setErro(e instanceof Error ? e.message : 'Não foi possível abrir o arquivo.')
    } finally {
      if (solicitacao === ultima.current) setProcessando(false)
    }
  }
  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-[#E7E1D2] bg-white p-4 sm:p-6">
        <label className="text-sm font-bold text-marinho">Selecionar extrato (.ofx)
          <input type="file" accept=".ofx" onChange={e => void carregar(e.target.files?.[0])} className="mt-2 block w-full rounded-lg border border-slate-300 p-3 text-sm" />
        </label>
        <p className="mt-2 text-sm text-slate-600">O arquivo é lido no navegador. Esta tela sugere correspondências, mas não altera saldos nem dá baixa.</p>
        {limiteAtingido && <p className="mt-2 text-sm text-amber-900">Há mais de 500 parcelas em aberto. A comparação usa apenas as 500 mais próximas do início da fila por vencimento.</p>}
        {processando && <p role="status" className="mt-2 text-sm">Lendo extrato…</p>}
        {erro && <p role="alert" className="mt-2 text-sm font-semibold text-red-800">{erro}</p>}
      </section>
      {previa && (
        <section className="rounded-2xl border border-[#E7E1D2] bg-white p-4 sm:p-6">
          <h2 className="break-all text-lg font-bold text-marinho">{nome}</h2>
          <p className="mt-1 text-sm text-slate-700">{previa.length} registros · {previa.filter(r => r.sugestao).length} sugestões</p>
          {previa.length > 300 && <p className="mt-2 text-xs text-slate-600">Mostrando os primeiros 300 registros.</p>}
          <ul className="mt-3 divide-y divide-slate-200">
            {previa.slice(0, 300).map(({ linha, sugestao, estado }) => (
              <li key={linha.fitId} className="grid gap-1 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto]">
                <div className="min-w-0 break-words">
                  <p className="font-semibold text-marinho">{linha.descricao || 'Sem descrição'}</p>
                  <p className="text-xs text-slate-600">{dataBr(linha.data)} · {sugestao ? 'Sugestão: ' + sugestao.descricao : estado === 'conferir' ? 'Mais de um par possível. Confira manualmente.' : 'Sem par exato na data e no valor.'}</p>
                </div>
                <p className="font-mono font-bold text-marinho">{moeda.format(linha.centavos / 100)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
