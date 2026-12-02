// B-06 — Teste de CARACTERIZAÇÃO do rateio de importação (calcResults).
// Fixa o resultado atual com 3 cenários: importação simplificada (courier/marítimo
// com peso cúbico), formal marítima e formal aérea. Não diz que a conta está certa:
// diz que ela não mudou. Os cenários são sintéticos, com ordem de grandeza real;
// as fixtures de rateios reais dependem da base restaurada (B-08).
import { describe, it, expect } from 'vitest'
import { calcResults, type GlobalParams, type RateioItem } from '../src/components/ferramentas/RateioView'

const r4 = (n: number) => Math.round(n * 10000) / 10000
const arred = <T,>(o: T): T => JSON.parse(JSON.stringify(o, (_k, v) => (typeof v === 'number' ? r4(v) : v)))

const item = (x: Partial<RateioItem> & Pick<RateioItem, 'id' | 'name'>): RateioItem => ({
  produtoId: null, qty: 100, unitUsd: 5, weightKg: 0.1, cCm: 10, lCm: 10, aCm: 5,
  ii: 60, ipi: 0, pis: 2.1, cofins: 9.65, icms: 17, targetPrice: 0, ...x,
})

const SIMPLIFICADA: { itens: RateioItem[]; p: GlobalParams } = {
  itens: [
    item({ id: 1, name: 'Pazinha 2.0mm', qty: 500, unitUsd: 0.85, weightKg: 0.03, cCm: 12, lCm: 4, aCm: 2, targetPrice: 29.9 }),
    item({ id: 2, name: 'Comedouro inox', qty: 200, unitUsd: 2.4, weightKg: 0.22, cCm: 18, lCm: 18, aCm: 6, targetPrice: 59.9 }),
    item({ id: 3, name: 'Corda de pular', qty: 300, unitUsd: 1.1, weightKg: 0.12, cCm: 15, lCm: 10, aCm: 4, targetPrice: 39.9 }),
  ],
  p: { dolar: 5.42, dolarFrete: 5.5, freightUsd: 480, taxesBrl: 3850.75, siscomex: 0, extras: 0, dasPercent: 6, mktPercent: 16.5, mktFixed: 6.25 },
}

const FORMAL_MARITIMO: { itens: RateioItem[]; p: GlobalParams } = {
  itens: [
    item({ id: 1, name: 'Smartwatch', qty: 1000, unitUsd: 9.8, weightKg: 0.12, ii: 16, ipi: 15, pis: 2.1, cofins: 9.65, icms: 18, targetPrice: 189.9 }),
    item({ id: 2, name: 'Fone TWS', qty: 2000, unitUsd: 3.15, weightKg: 0.06, ii: 16, ipi: 15, pis: 2.1, cofins: 9.65, icms: 18, targetPrice: 79.9 }),
    item({ id: 3, name: 'Organizador', qty: 800, unitUsd: 1.9, weightKg: 0.35, ii: 18, ipi: 9.75, pis: 2.1, cofins: 9.65, icms: 18, targetPrice: 49.9 }),
    item({ id: 4, name: 'Item sem preço', qty: 50, unitUsd: 4, weightKg: 0.5, ii: 18, ipi: 0, pis: 2.1, cofins: 9.65, icms: 18, targetPrice: 0 }),
  ],
  p: { dolar: 5.37, dolarFrete: 5.37, freightUsd: 3200, taxesBrl: 0, siscomex: 154.23, extras: 4890.5, dasPercent: 7.12, mktPercent: 14, mktFixed: 6.75 },
}

const FORMAL_AEREO: { itens: RateioItem[]; p: GlobalParams } = {
  itens: [
    item({ id: 1, name: 'Sensor', qty: 150, unitUsd: 14.5, weightKg: 0.08, ii: 14, ipi: 5, pis: 2.1, cofins: 9.65, icms: 18, targetPrice: 249.9 }),
    item({ id: 2, name: 'Cabo USB-C', qty: 600, unitUsd: 0.75, weightKg: 0.04, ii: 16, ipi: 6.5, pis: 2.1, cofins: 9.65, icms: 18, targetPrice: 34.9 }),
  ],
  p: { dolar: 5.6, dolarFrete: 5.75, freightUsd: 1150, taxesBrl: 0, siscomex: 214.5, extras: 1980, dasPercent: 6, mktPercent: 18, mktFixed: 0 },
}

describe('rateio: calcResults (caracterização)', () => {
  it('importação simplificada (peso cúbico, imposto rateado por FOB)', () => {
    expect(arred(calcResults(SIMPLIFICADA.itens, SIMPLIFICADA.p, 'simplificada'))).toMatchInlineSnapshot(`
      [
        {
          "cifUnitBrl": 5.2221,
          "fobTotalUsd": 425,
          "id": 1,
          "investidoLote": 3936.2058,
          "lucroLote": 4525.0442,
          "lucroUnit": 9.0501,
          "margemPct": 30.2679,
          "unitCostBrl": 7.8724,
          "weightTaxable": 15,
        },
        {
          "cifUnitBrl": 20.9797,
          "fobTotalUsd": 480,
          "id": 2,
          "investidoLote": 5692.5814,
          "lucroLote": 2341.9186,
          "lucroUnit": 11.7096,
          "margemPct": 19.5486,
          "unitCostBrl": 28.4629,
          "weightTaxable": 77.76,
        },
        {
          "cifUnitBrl": 8.4224,
          "fobTotalUsd": 330,
          "id": 3,
          "investidoLote": 3555.6628,
          "lucroLote": 3846.0872,
          "lucroUnit": 12.8203,
          "margemPct": 32.1311,
          "unitCostBrl": 11.8522,
          "weightTaxable": 36,
        },
      ]
    `)
  })
  it('importação formal marítima (II, IPI, PIS, COFINS, ICMS por dentro, despesas por peso)', () => {
    expect(arred(calcResults(FORMAL_MARITIMO.itens, FORMAL_MARITIMO.p, 'formal'))).toMatchInlineSnapshot(`
      [
        {
          "cifUnitBrl": 56.4096,
          "fobTotalUsd": 9800,
          "id": 1,
          "investidoLote": 101206.5227,
          "lucroLote": 41836.5973,
          "lucroUnit": 41.8366,
          "margemPct": 22.0309,
          "unitCostBrl": 101.2065,
          "weightTaxable": 120,
        },
        {
          "cifUnitBrl": 18.8073,
          "fobTotalUsd": 6300,
          "id": 2,
          "investidoLote": 67937.0806,
          "lucroLote": 44613.1594,
          "lucroUnit": 22.3066,
          "margemPct": 27.9181,
          "unitCostBrl": 33.9685,
          "weightTaxable": 120,
        },
        {
          "cifUnitBrl": 21.2386,
          "fobTotalUsd": 1520,
          "id": 3,
          "investidoLote": 32429.5747,
          "lucroLote": -6340.6787,
          "lucroUnit": -7.9258,
          "margemPct": -15.8835,
          "unitCostBrl": 40.537,
          "weightTaxable": 280,
        },
        {
          "cifUnitBrl": 37.2451,
          "fobTotalUsd": 200,
          "id": 4,
          "investidoLote": 3228.8877,
          "lucroLote": -3566.3877,
          "lucroUnit": -71.3278,
          "margemPct": 0,
          "unitCostBrl": 64.5778,
          "weightTaxable": 25,
        },
      ]
    `)
  })
  it('importação formal aérea (câmbio do frete diferente)', () => {
    expect(arred(calcResults(FORMAL_AEREO.itens, FORMAL_AEREO.p, 'formal'))).toMatchInlineSnapshot(`
      [
        {
          "cifUnitBrl": 95.8944,
          "fobTotalUsd": 2175,
          "id": 1,
          "investidoLote": 23950.594,
          "lucroLote": 4538.006,
          "lucroUnit": 30.2534,
          "margemPct": 12.1062,
          "unitCostBrl": 159.6706,
          "weightTaxable": 12,
        },
        {
          "cifUnitBrl": 11.5472,
          "fobTotalUsd": 450,
          "id": 2,
          "investidoLote": 13215.0514,
          "lucroLote": 2699.3486,
          "lucroUnit": 4.4989,
          "margemPct": 12.8909,
          "unitCostBrl": 22.0251,
          "weightTaxable": 24,
        },
      ]
    `)
  })
  it('mesmo lote nos dois modos e casos de borda', () => {
    const p = SIMPLIFICADA.p
    expect(arred(calcResults(SIMPLIFICADA.itens, p, 'formal'))).toMatchInlineSnapshot(`
      [
        {
          "cifUnitBrl": 5.4407,
          "fobTotalUsd": 425,
          "id": 1,
          "investidoLote": 5629.1416,
          "lucroLote": 2832.1084,
          "lucroUnit": 5.6642,
          "margemPct": 18.9439,
          "unitCostBrl": 11.2583,
          "weightTaxable": 15,
        },
        {
          "cifUnitBrl": 19.1217,
          "fobTotalUsd": 480,
          "id": 2,
          "investidoLote": 7913.6127,
          "lucroLote": 120.8873,
          "lucroUnit": 0.6044,
          "margemPct": 1.0091,
          "unitCostBrl": 39.5681,
          "weightTaxable": 44,
        },
        {
          "cifUnitBrl": 9.2967,
          "fobTotalUsd": 330,
          "id": 3,
          "investidoLote": 5771.2574,
          "lucroLote": 1630.4926,
          "lucroUnit": 5.435,
          "margemPct": 13.6215,
          "unitCostBrl": 19.2375,
          "weightTaxable": 36,
        },
      ]
    `)
    expect(calcResults([], p, 'formal')).toEqual([])
    // quantidade zero: hoje o custo unitário sai NaN (0/0); o snapshot abaixo mostra NaN como null
    expect(Number.isNaN(calcResults([item({ id: 9, name: 'zero', qty: 0, unitUsd: 3, targetPrice: 10 })], p, 'simplificada')[0].unitCostBrl)).toBe(true)
    expect(arred(calcResults([item({ id: 9, name: 'zero', qty: 0, unitUsd: 3, targetPrice: 10 })], p, 'simplificada'))).toMatchInlineSnapshot(`
      [
        {
          "cifUnitBrl": 0,
          "fobTotalUsd": 0,
          "id": 9,
          "investidoLote": null,
          "lucroLote": null,
          "lucroUnit": null,
          "margemPct": null,
          "unitCostBrl": null,
          "weightTaxable": 0,
        },
      ]
    `)
  })
})
