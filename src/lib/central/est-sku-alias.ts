import { z } from 'zod'

export const canaisSkuAlias = ['MERCADO_LIVRE', 'SHOPEE', 'AMAZON', 'MAGALU', 'TIKTOK', 'CASAS_BAHIA'] as const
const id = z.string().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/)
const sku = z.string().trim().min(1).max(100).regex(/^[^\p{Cc}]+$/u)
export const dadosCriarSkuAlias = z.object({
  canal: z.enum(canaisSkuAlias),
  alias: sku,
  skuInterno: sku,
})
export const dadosRemoverSkuAlias = z.object({ aliasId: id })
export type ResultadoSkuAlias = { ok: boolean; mensagem: string }

type Linha = { canal: string; sku: string; resultado: string; detalhe: string; skuBloqueio?: 'AUSENTE'; skuSugerido?: string }
export type ReferenciaSkuAlias = { canal: string; alias: string; skuInterno: string }
const chave = (canal: string, sku: string) => JSON.stringify([canal, sku])

// Só modifica a explicação de uma linha já bloqueada pelo SKU ausente.
export function orientarSkuAlias<T extends Linha>(linhas: T[], referencias: ReferenciaSkuAlias[]) {
  const mapa = new Map<string, string[]>()
  for (const r of referencias) {
    const k = chave(r.canal, r.alias)
    mapa.set(k, [...(mapa.get(k) ?? []), r.skuInterno])
  }
  return linhas.map(l => {
    if (l.resultado !== 'BLOQUEADA' || l.skuBloqueio !== 'AUSENTE') return l
    const candidatos = mapa.get(chave(l.canal, l.sku)) ?? []
    if (candidatos.length > 1) return { ...l, detalhe: 'Apelido de SKU ambíguo para este canal. Confira o catálogo.' }
    if (candidatos.length !== 1 || !candidatos[0]) return l
    return { ...l, skuSugerido: candidatos[0], detalhe: 'Apelido encontrado. Corrija o SKU no CSV e gere outra prévia. O apelido não permite confirmar a baixa.' }
  })
}

export function tabelaSkuAliasAusente(e: unknown) {
  return typeof e === 'object' && e !== null && 'code' in e && e.code === 'P2021'
}
