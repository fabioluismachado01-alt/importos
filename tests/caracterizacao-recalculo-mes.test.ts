// B-09 (base) — Teste de CARACTERIZAÇÃO de recalcularMes (actions/finance.ts).
// Banco e sessão simulados: captura o que seria gravado em faturamento_mes e fixa
// esse resultado. Serve para provar que a extração da parte pura (usada também pelo
// script só-leitura scripts/central/conferir-numeros.ts) não mudou nenhum número.
import { describe, it, expect, vi, beforeEach } from 'vitest'

type Lanc = { tipo: string; categoria: string; canal: string | null; valor: number; data: Date; descricao: string }
const db = vi.hoisted(() => ({
  lancamentos: [] as unknown[],
  fat: null as unknown,
  empresa: null as unknown,
  finConfig: null as unknown,
  gravado: null as null | { where: unknown; data: Record<string, unknown> },
}))

vi.mock('@/lib/auth', () => ({
  getAuthContext: async () => ({ user: { id: 'u1' }, workspaceId: 'ws1' }),
  exigirWorkspaceDaSessao: async () => ({ user: { id: 'u1' }, workspaceId: 'ws1' }),
}))
vi.mock('@/actions/aliquotas', () => ({ estimarAliquotasFuturas: async () => [] }))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    lancamento: { findMany: async () => db.lancamentos },
    faturamento_mes: {
      findFirst: async () => ({ id: 'fat1' }),
      findUnique: async () => db.fat,
      update: async (args: { where: unknown; data: Record<string, unknown> }) => { db.gravado = args; return {} },
    },
    empresa: { findUnique: async () => db.empresa },
    finance_config: { findUnique: async () => db.finConfig },
  },
}))

import { recalcularMes } from '../src/actions/finance'

const r4 = (n: number) => Math.round(n * 10000) / 10000
const dataLocal = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
function gravadoLegivel() {
  const d = db.gravado!.data
  return Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v instanceof Date ? dataLocal(v) : typeof v === 'number' ? r4(v) : v]))
}

const D = new Date(2026, 9, 1)
const L = (tipo: string, categoria: string, valor: number, descricao = '', canal: string | null = null): Lanc => ({ tipo, categoria, canal, valor, data: D, descricao })

const MES_COMPLETO: Lanc[] = [
  L('RECEITA', 'VENDA', 98450.37, '[ML] 1.204 pedidos', 'MERCADO_LIVRE'), // "1.204" com ponto de milhar
  L('RECEITA', 'VENDA', 21330.9, '[Shopee] 512 pedidos', 'SHOPEE'),
  L('RECEITA', 'VENDA', 15402.11, 'Amazon 188 pedidos', 'AMAZON'),
  L('RECEITA', 'VENDA', 3120, '[TikTok] 61 pedidos', 'TIKTOK'),
  L('RECEITA', 'VENDA', 870, 'Venda presencial', 'PRESENCIAL'),
  L('RECEITA', 'VENDA', 450, 'Canal novo 3 pedidos', 'CANAL_DESCONHECIDO'),
  L('DESPESA_VARIAVEL', 'CUSTO_PRODUTOS', 41230.55, 'CMV ML Import'),
  L('DESPESA_VARIAVEL', 'TARIFAS', 18930.12, 'Tarifas ML'),
  L('RECUPERACAO_DESPESA', 'TARIFAS', 412.3, 'Estorno de tarifa'),
  L('DESPESA_VARIAVEL', 'FRETE', 9120.4, 'Frete'),
  L('DESPESA_VARIAVEL', 'ADS_ML', 4890.33, 'Ads ML'),
  L('DESPESA_VARIAVEL', 'ADS_OUTROS', 1200, 'Ads Shopee'),
  L('DESPESA_VARIAVEL', 'ARMAZENAGEM', 610.2, 'Full'),
  L('DESPESA_VARIAVEL', 'FATURA_ML', 155.5, 'Fatura ML'),
  L('DESPESA_VARIAVEL', 'OUTRAS_TAXAS', 88.9, 'Taxas'),
  L('DESPESA_VARIAVEL', 'EMBALAGEM', 320, 'Embalagens (categoria fora do mapa)'),
  L('DESPESA_FIXA', 'PRO_LABORE', 3036, 'Pró-labore'),
  L('DESPESA_FIXA', 'INSS', 333.96, 'INSS'),
  L('DESPESA_FIXA', 'CONTABILIDADE', 450, 'Contabilidade'),
  L('DESPESA_FIXA', 'ERP', 199.9, 'ERP'),
  L('DESPESA_FIXA', 'EMPRESTIMO', 2780.45, 'Empréstimo'),
  L('DESPESA_FIXA', 'ALUGUEL', 1500, 'Aluguel'),
  L('DESPESA_FIXA', 'PAGINA_ML', 49.9, 'Página ML'),
  L('DESPESA_FIXA', 'PREVIDENCIA_PRIVADA', 999, 'Previdência lançada (ignorada pelo engine)'),
  L('DESPESA_FIXA', 'OUTRA_FIXA', 210, 'Internet'),
  L('DAS', 'DAS', 9400, 'DAS lançado'),
]

describe('recalcularMes (caracterização)', () => {
  beforeEach(() => {
    db.lancamentos = MES_COMPLETO
    db.empresa = { aliquota_simples: 6.74 }
    db.finConfig = { percentual_dlr_socio: 0.5, percentual_reinvestimento: 0.5, formula_previdencia: 'PRO_LABORE*0.20+LUCRO_BRUTO*0.11' }
    db.fat = {
      aliquota_simples: 0.0712, meta_mes: 150000, dias_no_mes: 31, dias_com_venda: 0,
      dlr_modo: 'PERCENTUAL', dlr_percentual_custom: null, dlr_valor_fixo: null,
      das_valor_real: 9500, das_status: 'PENDENTE',
    }
    db.gravado = null
  })

  it('mês completo com DAS pendente (estimado)', async () => {
    await recalcularMes('fat1', 'ws1', 2026, 10)
    expect(db.gravado!.where).toEqual({ id: 'fat1' })
    expect(gravadoLegivel()).toMatchInlineSnapshot(`
      {
        "break_even": 36806.6473,
        "das_valor_calc": 9941.1847,
        "das_vencimento": "2026-11-20",
        "desp_ads_ml": 4890.33,
        "desp_ads_outros": 1200,
        "desp_aluguel": 1500,
        "desp_armazenagem": 610.2,
        "desp_contabilidade": 450,
        "desp_custo_produtos": 41230.55,
        "desp_emprestimo": 2780.45,
        "desp_erp": 199.9,
        "desp_fatura_ml": 155.5,
        "desp_fixas_outras": 210,
        "desp_frete": 9120.4,
        "desp_inss": 333.96,
        "desp_outras": 320,
        "desp_outras_taxas": 88.9,
        "desp_pagina_ml": 49.9,
        "desp_previdencia_privada": 5555.9114,
        "desp_pro_labore": 3036,
        "desp_tarifas": 18517.82,
        "dias_com_venda": 31,
        "dlr_socio": 19716.19,
        "lucro_bruto": 44988.2853,
        "lucro_liquido": 39432.374,
        "margem_contribuicao": 38.3521,
        "receita_amazon": 15402.11,
        "receita_casas_bahia": 0,
        "receita_magalu": 0,
        "receita_ml": 98450.37,
        "receita_outros": 450,
        "receita_presencial": 870,
        "receita_shopee": 21330.9,
        "receita_tiktok": 3120,
        "receita_total": 139623.38,
        "reinvestimento": 19716.18,
        "roas_atual": 22.9254,
        "ticket_medio": 144.239,
      }
    `)
  })

  it('DAS pago substitui o estimado; DLR fixo', async () => {
    db.fat = { ...(db.fat as object), das_status: 'PAGO', das_valor_real: 9612.33, dlr_modo: 'FIXO', dlr_valor_fixo: 5000 }
    await recalcularMes('fat1', 'ws1', 2026, 10)
    expect(gravadoLegivel()).toMatchInlineSnapshot(`
      {
        "break_even": 36675.7333,
        "das_valor_calc": 9612.33,
        "das_vencimento": "2026-11-20",
        "desp_ads_ml": 4890.33,
        "desp_ads_outros": 1200,
        "desp_aluguel": 1500,
        "desp_armazenagem": 610.2,
        "desp_contabilidade": 450,
        "desp_custo_produtos": 41230.55,
        "desp_emprestimo": 2780.45,
        "desp_erp": 199.9,
        "desp_fatura_ml": 155.5,
        "desp_fixas_outras": 210,
        "desp_frete": 9120.4,
        "desp_inss": 333.96,
        "desp_outras": 320,
        "desp_outras_taxas": 88.9,
        "desp_pagina_ml": 49.9,
        "desp_previdencia_privada": 5592.0854,
        "desp_pro_labore": 3036,
        "desp_tarifas": 18517.82,
        "dias_com_venda": 31,
        "dlr_socio": 5000,
        "lucro_bruto": 45317.14,
        "lucro_liquido": 39725.0546,
        "margem_contribuicao": 38.5876,
        "receita_amazon": 15402.11,
        "receita_casas_bahia": 0,
        "receita_magalu": 0,
        "receita_ml": 98450.37,
        "receita_outros": 450,
        "receita_presencial": 870,
        "receita_shopee": 21330.9,
        "receita_tiktok": 3120,
        "receita_total": 139623.38,
        "reinvestimento": 34725.0546,
        "roas_atual": 22.9254,
        "ticket_medio": 144.239,
      }
    `)
  })

  it('sem faturamento_mes, sem empresa/config e só Amazon (dias_com_venda)', async () => {
    db.fat = null
    db.empresa = null
    db.finConfig = null
    db.lancamentos = [L('RECEITA', 'VENDA', 5000, 'Amazon 40 pedidos', 'AMAZON'), L('DESPESA_VARIAVEL', 'CUSTO_PRODUTOS', 2000, 'CMV')]
    await recalcularMes('fat1', 'ws1', 2026, 12)
    expect(gravadoLegivel()).toMatchInlineSnapshot(`
      {
        "break_even": 550,
        "das_valor_calc": 300,
        "das_vencimento": "2027-01-20",
        "desp_ads_ml": 0,
        "desp_ads_outros": 0,
        "desp_aluguel": 0,
        "desp_armazenagem": 0,
        "desp_contabilidade": 0,
        "desp_custo_produtos": 2000,
        "desp_emprestimo": 0,
        "desp_erp": 0,
        "desp_fatura_ml": 0,
        "desp_fixas_outras": 0,
        "desp_frete": 0,
        "desp_inss": 0,
        "desp_outras": 0,
        "desp_outras_taxas": 0,
        "desp_pagina_ml": 0,
        "desp_previdencia_privada": 297,
        "desp_pro_labore": 0,
        "desp_tarifas": 0,
        "dias_com_venda": 30,
        "dlr_socio": 1201.5,
        "lucro_bruto": 2700,
        "lucro_liquido": 2403,
        "margem_contribuicao": 54,
        "receita_amazon": 5000,
        "receita_casas_bahia": 0,
        "receita_magalu": 0,
        "receita_ml": 0,
        "receita_outros": 0,
        "receita_presencial": 0,
        "receita_shopee": 0,
        "receita_tiktok": 0,
        "receita_total": 5000,
        "reinvestimento": 1201.5,
        "roas_atual": 0,
        "ticket_medio": 125,
      }
    `)
  })

  it('só Amazon com dias_com_venda gravado e percentual de DLR próprio do mês', async () => {
    db.fat = { ...(db.fat as object), dias_com_venda: 17, dlr_percentual_custom: 0.3 }
    db.lancamentos = [L('RECEITA', 'VENDA', 8000, 'Amazon 70 pedidos', 'AMAZON'), L('DESPESA_VARIAVEL', 'TARIFAS', 1200, 'Tarifas')]
    await recalcularMes('fat1', 'ws1', 2026, 2)
    expect(gravadoLegivel()).toMatchInlineSnapshot(`
      {
        "break_even": 880,
        "das_valor_calc": 569.6,
        "das_vencimento": "2026-03-20",
        "desp_ads_ml": 0,
        "desp_ads_outros": 0,
        "desp_aluguel": 0,
        "desp_armazenagem": 0,
        "desp_contabilidade": 0,
        "desp_custo_produtos": 0,
        "desp_emprestimo": 0,
        "desp_erp": 0,
        "desp_fatura_ml": 0,
        "desp_fixas_outras": 0,
        "desp_frete": 0,
        "desp_inss": 0,
        "desp_outras": 0,
        "desp_outras_taxas": 0,
        "desp_pagina_ml": 0,
        "desp_previdencia_privada": 685.344,
        "desp_pro_labore": 0,
        "desp_tarifas": 1200,
        "dias_com_venda": 17,
        "dlr_socio": 1663.52,
        "lucro_bruto": 6230.4,
        "lucro_liquido": 5545.056,
        "margem_contribuicao": 77.88,
        "receita_amazon": 8000,
        "receita_casas_bahia": 0,
        "receita_magalu": 0,
        "receita_ml": 0,
        "receita_outros": 0,
        "receita_presencial": 0,
        "receita_shopee": 0,
        "receita_tiktok": 0,
        "receita_total": 8000,
        "reinvestimento": 3881.54,
        "roas_atual": 0,
        "ticket_medio": 114.2857,
      }
    `)
  })
})
