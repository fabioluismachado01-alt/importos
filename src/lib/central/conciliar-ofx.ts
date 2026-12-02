import type { LinhaOfx } from './ofx'

export type ParcelaConciliavel = { id: string; data: string; centavos: number; descricao: string }
export type ConciliacaoOfx = {
  linha: LinhaOfx
  sugestao: ParcelaConciliavel | null
  estado: 'sugerida' | 'conferir' | 'sem-par'
}

export function sugerirConciliacaoOfx(linhas: readonly LinhaOfx[], parcelas: readonly ParcelaConciliavel[]): ConciliacaoOfx[] {
  const pares = new Map<string, ParcelaConciliavel[]>()
  const contagem = new Map<string, number>()
  const chave = (item: { data: string; centavos: number }) => item.data + ':' + item.centavos
  for (const p of parcelas) {
    const k = chave(p)
    pares.set(k, [...(pares.get(k) ?? []), p])
  }
  for (const l of linhas) contagem.set(chave(l), (contagem.get(chave(l)) ?? 0) + 1)
  return linhas.map(linha => {
    const k = chave(linha)
    const candidatos = pares.get(k) ?? []
    if (candidatos.length === 0) return { linha, sugestao: null, estado: 'sem-par' }
    if (candidatos.length !== 1 || contagem.get(k) !== 1) return { linha, sugestao: null, estado: 'conferir' }
    return { linha, sugestao: candidatos[0], estado: 'sugerida' }
  })
}
