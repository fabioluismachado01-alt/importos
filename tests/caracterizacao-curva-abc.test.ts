// B-07 — Teste de CARACTERIZAÇÃO da curva ABC do Mercado Livre (getMLCurvaABC).
// A action é chamada com o banco e a sessão simulados (vi.mock), para fixar o
// resultado atual antes e depois da extração da parte pura para src/lib/curva-abc.ts.
// Fixa o comportamento atual mesmo onde ele parece discutível (ver LOG.md).
import { describe, it, expect, vi, beforeEach } from 'vitest'

const dados = vi.hoisted(() => ({ pedidos: [] as unknown[], cancelados: [] as unknown[] }))

vi.mock('@/lib/auth', () => ({
  getAuthContext: async () => ({ user: { id: 'u1' }, workspaceId: 'ws1' }),
  getSession: async () => ({}),
}))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    ml_pedido: {
      findMany: async (args: { where: { status: unknown } }) =>
        args.where.status === 'cancelled' ? dados.cancelados : dados.pedidos,
    },
  },
}))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))

import { getMLCurvaABC } from '../src/actions/ml'

const r4 = (n: number) => Math.round(n * 10000) / 10000
const arred = <T,>(o: T): T => JSON.parse(JSON.stringify(o, (_k, v) => (typeof v === 'number' ? r4(v) : v)))

type P = { titulo: string; foto_url: string | null; sku: string | null; ml_item_id: string; quantidade: number; valor_venda: number; tarifa: number; frete_vendedor: number; custo_produto: number | null }
const ped = (x: Partial<P> & Pick<P, 'ml_item_id' | 'valor_venda'>): P => ({
  titulo: `Anúncio ${x.ml_item_id}`, foto_url: null, sku: null, quantidade: 1, tarifa: 0, frete_vendedor: 0, custo_produto: null, ...x,
})

describe('curva ABC ML (caracterização)', () => {
  beforeEach(() => { dados.pedidos = []; dados.cancelados = [] })

  it('mix com SKU, sem SKU, prejuízo, custo nulo, kit (quantidade > 1) e canceladas', async () => {
    dados.pedidos = [
      ped({ ml_item_id: 'MLB1', sku: 'PAZ-20', valor_venda: 59.8, quantidade: 2, tarifa: 9.87, frete_vendedor: 12.35, custo_produto: 6.1, foto_url: 'f1' }),
      ped({ ml_item_id: 'MLB1', sku: 'PAZ-20', valor_venda: 29.9, tarifa: 4.93, frete_vendedor: 0, custo_produto: 6.1 }),
      ped({ ml_item_id: 'MLB9', sku: 'PAZ-20', valor_venda: 29.9, tarifa: 4.93, frete_vendedor: 6.5, custo_produto: 6.1 }),
      ped({ ml_item_id: 'MLB2', sku: 'COM-INOX', valor_venda: 159.9, tarifa: 26.38, frete_vendedor: 22.9, custo_produto: 31.4 }),
      ped({ ml_item_id: 'MLB2', sku: 'COM-INOX', valor_venda: 159.9, tarifa: 26.38, frete_vendedor: 22.9, custo_produto: 31.4 }),
      ped({ ml_item_id: 'MLB3', sku: null, valor_venda: 89.9, tarifa: 14.83, frete_vendedor: 19.95, custo_produto: null }),
      ped({ ml_item_id: 'MLB4', sku: 'CORDA', valor_venda: 39.9, tarifa: 6.58, frete_vendedor: 22.5, custo_produto: 18.7 }),
      ped({ ml_item_id: 'MLB5', sku: 'TAPETE', valor_venda: 249.9, tarifa: 41.23, frete_vendedor: 0, custo_produto: 72 }),
      ped({ ml_item_id: 'MLB6', sku: 'GARRAFA', valor_venda: 19.9, tarifa: 3.28, frete_vendedor: 0, custo_produto: 4.2 }),
    ]
    dados.cancelados = [{ sku: 'PAZ-20', ml_item_id: 'MLB1' }, { sku: null, ml_item_id: 'MLB3' }, { sku: 'X-SEM-VENDA', ml_item_id: 'MLB7' }]
    expect(arred(await getMLCurvaABC({ dias: 30 }))).toMatchInlineSnapshot(`
      [
        {
          "acum_fat": 38.1168,
          "acum_lucro": 37.7895,
          "canceladas": 0,
          "chave": "COM-INOX",
          "classe_fat": "A",
          "classe_lucro": "A",
          "faturamento": 319.8,
          "foto_url": null,
          "lucro": 158.44,
          "margem": 49.5435,
          "pct_fat": 38.1168,
          "pct_lucro": 37.7895,
          "sku": "COM-INOX",
          "ticket_medio": 159.9,
          "titulo": "Anúncio MLB2",
          "unidades": 2,
          "vendas": 2,
        },
        {
          "acum_fat": 67.9023,
          "acum_lucro": 70.3866,
          "canceladas": 0,
          "chave": "TAPETE",
          "classe_fat": "A",
          "classe_lucro": "A",
          "faturamento": 249.9,
          "foto_url": null,
          "lucro": 136.67,
          "margem": 54.6899,
          "pct_fat": 29.7855,
          "pct_lucro": 32.5971,
          "sku": "TAPETE",
          "ticket_medio": 249.9,
          "titulo": "Anúncio MLB5",
          "unidades": 1,
          "vendas": 1,
        },
        {
          "acum_fat": 82.1573,
          "acum_lucro": 83.891,
          "canceladas": 1,
          "chave": "PAZ-20",
          "classe_fat": "B",
          "classe_lucro": "B",
          "faturamento": 119.6,
          "foto_url": "f1",
          "lucro": 56.62,
          "margem": 47.3411,
          "pct_fat": 14.2551,
          "pct_lucro": 13.5044,
          "sku": "PAZ-20",
          "ticket_medio": 39.8667,
          "titulo": "Anúncio MLB1",
          "unidades": 4,
          "vendas": 3,
        },
        {
          "acum_fat": 92.8725,
          "acum_lucro": 97.0377,
          "canceladas": 1,
          "chave": "MLB3",
          "classe_fat": "B",
          "classe_lucro": "C",
          "faturamento": 89.9,
          "foto_url": null,
          "lucro": 55.12,
          "margem": 61.3126,
          "pct_fat": 10.7151,
          "pct_lucro": 13.1467,
          "sku": null,
          "ticket_medio": 89.9,
          "titulo": "Anúncio MLB3",
          "unidades": 1,
          "vendas": 1,
        },
        {
          "acum_fat": 97.6281,
          "acum_lucro": 97.0377,
          "canceladas": 0,
          "chave": "CORDA",
          "classe_fat": "C",
          "classe_lucro": "C",
          "faturamento": 39.9,
          "foto_url": null,
          "lucro": -7.88,
          "margem": -19.7494,
          "pct_fat": 4.7557,
          "pct_lucro": 0,
          "sku": "CORDA",
          "ticket_medio": 39.9,
          "titulo": "Anúncio MLB4",
          "unidades": 1,
          "vendas": 1,
        },
        {
          "acum_fat": 100,
          "acum_lucro": 100,
          "canceladas": 0,
          "chave": "GARRAFA",
          "classe_fat": "C",
          "classe_lucro": "C",
          "faturamento": 19.9,
          "foto_url": null,
          "lucro": 12.42,
          "margem": 62.4121,
          "pct_fat": 2.3719,
          "pct_lucro": 2.9623,
          "sku": "GARRAFA",
          "ticket_medio": 19.9,
          "titulo": "Anúncio MLB6",
          "unidades": 1,
          "vendas": 1,
        },
      ]
    `)
  })

  it('um único SKU e lista vazia', async () => {
    dados.pedidos = [ped({ ml_item_id: 'MLB1', sku: 'UNICO', valor_venda: 100, tarifa: 10, custo_produto: 30 })]
    expect(arred(await getMLCurvaABC())).toMatchInlineSnapshot(`
      [
        {
          "acum_fat": 100,
          "acum_lucro": 100,
          "canceladas": 0,
          "chave": "UNICO",
          "classe_fat": "C",
          "classe_lucro": "C",
          "faturamento": 100,
          "foto_url": null,
          "lucro": 60,
          "margem": 60,
          "pct_fat": 100,
          "pct_lucro": 100,
          "sku": "UNICO",
          "ticket_medio": 100,
          "titulo": "Anúncio MLB1",
          "unidades": 1,
          "vendas": 1,
        },
      ]
    `)
    dados.pedidos = []
    expect(await getMLCurvaABC()).toEqual([])
  })

  it('todos com prejuízo (total de lucro positivo = 0)', async () => {
    dados.pedidos = [
      ped({ ml_item_id: 'MLB1', sku: 'A', valor_venda: 20, tarifa: 5, frete_vendedor: 20, custo_produto: 10 }),
      ped({ ml_item_id: 'MLB2', sku: 'B', valor_venda: 30, tarifa: 5, frete_vendedor: 20, custo_produto: 10 }),
    ]
    expect(arred(await getMLCurvaABC())).toMatchInlineSnapshot(`
      [
        {
          "acum_fat": 60,
          "acum_lucro": 0,
          "canceladas": 0,
          "chave": "B",
          "classe_fat": "A",
          "classe_lucro": "A",
          "faturamento": 30,
          "foto_url": null,
          "lucro": -5,
          "margem": -16.6667,
          "pct_fat": 60,
          "pct_lucro": 0,
          "sku": "B",
          "ticket_medio": 30,
          "titulo": "Anúncio MLB2",
          "unidades": 1,
          "vendas": 1,
        },
        {
          "acum_fat": 100,
          "acum_lucro": 0,
          "canceladas": 0,
          "chave": "A",
          "classe_fat": "C",
          "classe_lucro": "A",
          "faturamento": 20,
          "foto_url": null,
          "lucro": -15,
          "margem": -75,
          "pct_fat": 40,
          "pct_lucro": 0,
          "sku": "A",
          "ticket_medio": 20,
          "titulo": "Anúncio MLB1",
          "unidades": 1,
          "vendas": 1,
        },
      ]
    `)
  })
})

describe('calcularCurvaABC (função pura extraída)', () => {
  it('dá o mesmo resultado que a action', async () => {
    const { calcularCurvaABC } = await import('../src/lib/curva-abc')
    dados.pedidos = [
      ped({ ml_item_id: 'MLB1', sku: 'A', valor_venda: 120, tarifa: 12, frete_vendedor: 8, custo_produto: 40 }),
      ped({ ml_item_id: 'MLB2', sku: null, valor_venda: 60, tarifa: 6, custo_produto: 10, quantidade: 3 }),
    ]
    dados.cancelados = [{ sku: null, ml_item_id: 'MLB2' }]
    expect(await getMLCurvaABC()).toEqual(calcularCurvaABC(dados.pedidos as never, dados.cancelados as never))
  })
})
