// Curva ABC do Mercado Livre: agrupa pedidos por SKU (ou anúncio) e classifica por
// faturamento e por lucro. Parte pura extraída de getMLCurvaABC (actions/ml.ts) na B-07,
// sem mudar nenhuma conta; tests/caracterizacao-curva-abc.test.ts fixa o resultado.
import { custoTotalLinha } from './ml-calculos'

export type CurvaABCItem = {
  chave: string
  titulo: string
  foto_url: string | null
  sku: string | null
  faturamento: number
  lucro: number
  margem: number        // lucro / faturamento %
  vendas: number
  unidades: number
  canceladas: number    // pedidos cancelados no período
  ticket_medio: number
  pct_fat: number
  pct_lucro: number
  acum_fat: number
  acum_lucro: number
  classe_fat: 'A' | 'B' | 'C'
  classe_lucro: 'A' | 'B' | 'C'
}

export type PedidoCurvaABC = {
  titulo: string
  foto_url: string | null
  sku: string | null
  ml_item_id: string
  quantidade: number
  valor_venda: number
  tarifa: number
  frete_vendedor: number
  custo_produto: number | null
}

export type CanceladoCurvaABC = { sku: string | null; ml_item_id: string }

export function calcularCurvaABC(pedidos: PedidoCurvaABC[], cancelados: CanceladoCurvaABC[]): CurvaABCItem[] {
  // Mapa de canceladas por chave
  const canceladasMap = new Map<string, number>()
  for (const c of cancelados) {
    const chave = c.sku ?? c.ml_item_id
    canceladasMap.set(chave, (canceladasMap.get(chave) ?? 0) + 1)
  }

  // Agrupa por SKU (ou ml_item_id)
  const mapa = new Map<string, {
    titulo: string; foto_url: string | null; sku: string | null
    faturamento: number; lucro: number; vendas: number; unidades: number
  }>()

  for (const p of pedidos) {
    const chave = p.sku ?? p.ml_item_id
    const lucro = p.valor_venda - p.tarifa - p.frete_vendedor - custoTotalLinha(p)
    const curr = mapa.get(chave) ?? {
      titulo: p.titulo, foto_url: p.foto_url, sku: p.sku,
      faturamento: 0, lucro: 0, vendas: 0, unidades: 0,
    }
    mapa.set(chave, {
      ...curr,
      foto_url: curr.foto_url ?? p.foto_url,
      faturamento: curr.faturamento + p.valor_venda,
      lucro: curr.lucro + lucro,
      vendas: curr.vendas + 1,
      unidades: curr.unidades + p.quantidade,
    })
  }

  const totalFat   = Array.from(mapa.values()).reduce((s, v) => s + v.faturamento, 0)
  const totalLucro = Array.from(mapa.values()).reduce((s, v) => s + Math.max(v.lucro, 0), 0)

  const porFat = Array.from(mapa.entries()).sort((a, b) => b[1].faturamento - a[1].faturamento)

  let acumFat = 0, acumLucro = 0

  const result: CurvaABCItem[] = porFat.map(([chave, v]) => {
    const pct_fat   = totalFat   > 0 ? (v.faturamento / totalFat)   * 100 : 0
    const pct_lucro = totalLucro > 0 ? (Math.max(v.lucro, 0) / totalLucro) * 100 : 0
    acumFat   += pct_fat
    acumLucro += pct_lucro

    return {
      chave,
      titulo: v.titulo,
      foto_url: v.foto_url,
      sku: v.sku,
      faturamento: v.faturamento,
      lucro: v.lucro,
      margem: v.faturamento > 0 ? (v.lucro / v.faturamento) * 100 : 0,
      vendas: v.vendas,
      unidades: v.unidades,
      canceladas: canceladasMap.get(chave) ?? 0,
      ticket_medio: v.vendas > 0 ? v.faturamento / v.vendas : 0,
      pct_fat,
      pct_lucro,
      acum_fat: acumFat,
      acum_lucro: acumLucro,
      classe_fat:   acumFat   <= 80 ? 'A' : acumFat   <= 95 ? 'B' : 'C',
      classe_lucro: acumLucro <= 80 ? 'A' : acumLucro <= 95 ? 'B' : 'C',
    }
  })

  return result
}
