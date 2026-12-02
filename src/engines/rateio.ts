// Rateio de importação: custo unitário por item e simulação de venda.
// Movido de components/ferramentas/RateioView.tsx (B-06) sem mudar nenhuma linha
// de cálculo; o teste tests/caracterizacao-rateio.test.ts garante o mesmo resultado.

export type Mode = 'simplificada' | 'formal'

export interface GlobalParams {
  dolar: number
  dolarFrete: number   // câmbio do frete (courier/DIR) — pode diferir do dólar da mercadoria
  freightUsd: number
  // Simplificada
  taxesBrl: number
  // Formal
  siscomex: number
  extras: number
  // Venda
  dasPercent: number
  mktPercent: number
  mktFixed: number
}

export interface RateioItem {
  id: number
  name: string
  produtoId: string | null   // vínculo com produto_catalogo
  qty: number
  unitUsd: number
  // Simplificada: dimensões e peso
  weightKg: number
  cCm: number
  lCm: number
  aCm: number
  // Formal: alíquotas %
  ii: number
  ipi: number
  pis: number
  cofins: number
  icms: number
  // Simulação de venda
  targetPrice: number
}

export interface ItemResult {
  id: number
  unitCostBrl: number
  cifUnitBrl: number       // CIF/unidade = base dos créditos PIS/COFINS
  weightTaxable: number
  fobTotalUsd: number
  lucroUnit: number
  margemPct: number
  lucroLote: number
  investidoLote: number
}

// ─── Cálculos ─────────────────────────────────────────────────────────────────

export function calcResults(items: RateioItem[], p: GlobalParams, mode: Mode): ItemResult[] {
  // 1. Peso taxável por item
  const withWeight = items.map(item => {
    const pesoReal = item.weightKg * item.qty
    const pesoVol  = ((item.cCm * item.lCm * item.aCm) / 5000) * item.qty
    const weightTaxable = mode === 'simplificada' ? Math.max(pesoReal, pesoVol) : pesoReal
    const fobTotalUsd = item.qty * item.unitUsd
    return { item, weightTaxable, fobTotalUsd }
  })

  const totalFobUsd   = withWeight.reduce((s, x) => s + x.fobTotalUsd, 0)
  const totalWeightTx = withWeight.reduce((s, x) => s + x.weightTaxable, 0)

  return withWeight.map(({ item, weightTaxable, fobTotalUsd }) => {
    const propPeso = totalWeightTx > 0 ? weightTaxable / totalWeightTx : 0
    const propFob  = totalFobUsd  > 0 ? fobTotalUsd  / totalFobUsd  : 0

    const fobBrl   = fobTotalUsd * p.dolar
    const freteBrl = p.freightUsd * propPeso * p.dolarFrete
    // CIF = FOB + Frete+Seguro (base dos créditos PIS/COFINS de importação)
    const cifBrl   = fobBrl + freteBrl
    const cifUnitBrl = item.qty > 0 ? cifBrl / item.qty : 0

    let unitCostBrl = 0

    if (mode === 'simplificada') {
      const imposBrl = p.taxesBrl * propFob
      unitCostBrl = (cifBrl + imposBrl) / item.qty
    } else {
      const iiVal     = cifBrl * (item.ii     / 100)
      const ipiVal    = (cifBrl + iiVal) * (item.ipi / 100)
      const pisVal    = cifBrl * (item.pis    / 100)
      const cofVal    = cifBrl * (item.cofins / 100)
      const desp      = (p.siscomex + p.extras) * propPeso
      const preIcms   = cifBrl + iiVal + ipiVal + pisVal + cofVal + desp
      const baseTotal = preIcms / (1 - item.icms / 100)
      unitCostBrl = baseTotal / item.qty
    }

    // Simulação de venda
    const v         = item.targetPrice
    const dasVal    = v * (p.dasPercent  / 100)
    const mktVal    = v * (p.mktPercent  / 100) + p.mktFixed
    const lucroUnit = v - unitCostBrl - dasVal - mktVal
    const margemPct = v > 0 ? (lucroUnit / v) * 100 : 0
    const lucroLote     = lucroUnit * item.qty
    const investidoLote = unitCostBrl * item.qty

    return { id: item.id, unitCostBrl, cifUnitBrl, weightTaxable, fobTotalUsd, lucroUnit, margemPct, lucroLote, investidoLote }
  })
}
