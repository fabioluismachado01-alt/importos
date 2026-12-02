// B-05 — Testes de CARACTERIZAÇÃO: fixam o resultado ATUAL de DAS, DIFAL e do simulador
// de impostos. Não dizem que o cálculo está certo; dizem que ele não mudou. Se um destes
// testes quebrar, alguém mudou um número: só atualizar o snapshot com decisão registrada
// em DECISOES.md. Suspeitas encontradas ficam em docs/central/LOG.md ("suspeita, não alterada").
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import { calcularDAS, calcularDASAnual, getStatusDASLabel } from '../src/engines/das'
import { calcularDIFAL, aliqInterestadual, estimarDIFALMensal, TABELA_UF, type UF } from '../src/engines/difal'
import { calcularSimples, calcularPresumido, calcularLucroReal, comparar, type AnexoSimples } from '../src/engines/impostos'
import { calcularDASVencimento } from '../src/engines/finance'

const r2 = (n: number) => Math.round(n * 100) / 100
const r4 = (n: number) => Math.round(n * 10000) / 10000
const dataLocal = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
function arred<T>(o: T): T {
  return JSON.parse(JSON.stringify(o, (_k, v) => (typeof v === 'number' ? r4(v) : v)))
}

describe('DAS (engines/das.ts)', () => {
  beforeAll(() => { vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 5, 15, 10, 0, 0)) }) // 15/06/2026 local
  afterAll(() => { vi.useRealTimers() })

  it('valor, vencimento e alerta por competência', () => {
    const casos = [
      { receitaBruta: 100000, aliquota: 6, ano: 2026, mes: 5 },   // vence 20/06 → 5 dias
      { receitaBruta: 87543.21, aliquota: 7.3, ano: 2026, mes: 4 }, // vencido
      { receitaBruta: 50000, aliquota: 4, ano: 2026, mes: 6 },    // vence 20/07
      { receitaBruta: 12000, aliquota: 6, ano: 2025, mes: 12 },   // virada de ano
      { receitaBruta: 0, aliquota: 6, ano: 2026, mes: 5 },
    ]
    const saida = casos.map((c) => {
      const r = calcularDAS(c)
      return { periodo: r.periodo, valor: r2(r.valor), vencimento: dataLocal(r.vencimento), dias: r.diasParaVencer, status: r.statusAlerta, label: getStatusDASLabel(r.statusAlerta) }
    })
    expect(saida).toMatchInlineSnapshot(`
      [
        {
          "dias": 5,
          "label": "Vence em breve",
          "periodo": "2026-05",
          "status": "PROXIMO",
          "valor": 6000,
          "vencimento": "2026-06-20",
        },
        {
          "dias": -26,
          "label": "Vencido",
          "periodo": "2026-04",
          "status": "VENCIDO",
          "valor": 6390.65,
          "vencimento": "2026-05-20",
        },
        {
          "dias": 35,
          "label": "Em dia",
          "periodo": "2026-06",
          "status": "OK",
          "valor": 2000,
          "vencimento": "2026-07-20",
        },
        {
          "dias": -146,
          "label": "Vencido",
          "periodo": "2025-12",
          "status": "VENCIDO",
          "valor": 720,
          "vencimento": "2026-01-20",
        },
        {
          "dias": 5,
          "label": "Vence em breve",
          "periodo": "2026-05",
          "status": "PROXIMO",
          "valor": 0,
          "vencimento": "2026-06-20",
        },
      ]
    `)
  })

  it('limites do alerta: 0, 1, 2, 5 e 6 dias', () => {
    const alertas = [20, 19, 18, 15, 14].map((dia) => {
      vi.setSystemTime(new Date(2026, 5, dia, 9, 0, 0))
      const r = calcularDAS({ receitaBruta: 1000, aliquota: 6, ano: 2026, mes: 5 })
      return `${r.diasParaVencer}:${r.statusAlerta}`
    })
    vi.setSystemTime(new Date(2026, 5, 21, 9, 0, 0))
    alertas.push(`${calcularDAS({ receitaBruta: 1000, aliquota: 6, ano: 2026, mes: 5 }).diasParaVencer}:${calcularDAS({ receitaBruta: 1000, aliquota: 6, ano: 2026, mes: 5 }).statusAlerta}`)
    expect(alertas).toMatchInlineSnapshot(`
      [
        "0:URGENTE",
        "1:URGENTE",
        "2:PROXIMO",
        "5:PROXIMO",
        "6:OK",
        "-1:VENCIDO",
      ]
    `)
  })

  it('DAS anual (alíquota em percentual)', () => {
    expect(arred(calcularDASAnual([
      { receita_bruta: 100000, aliquota_simples: 6, das_valor_real: 5900 },
      { receita_bruta: 80000, aliquota_simples: 6.5, das_valor_real: null },
      { receita_bruta: 120000, aliquota_simples: 7.12 },
    ]))).toMatchInlineSnapshot(`
      {
        "mediaMensal": 100000,
        "totalDASCalc": 19744,
        "totalDASPago": 5900,
        "totalReceita": 300000,
      }
    `)
    expect(calcularDASAnual([])).toMatchInlineSnapshot(`
      {
        "mediaMensal": 0,
        "totalDASCalc": 0,
        "totalDASPago": 0,
        "totalReceita": 0,
      }
    `)
  })

  it('DAS anual com alíquota gravada em decimal (0,06) — comportamento atual', () => {
    expect(arred(calcularDASAnual([{ receita_bruta: 100000, aliquota_simples: 0.06 }]))).toMatchInlineSnapshot(`
      {
        "mediaMensal": 100000,
        "totalDASCalc": 60,
        "totalDASPago": 0,
        "totalReceita": 100000,
      }
    `)
  })

  it('vencimento do DAS usado no recálculo do mês (engines/finance.ts)', () => {
    expect([[2026, 1], [2026, 11], [2026, 12]].map(([a, m]) => dataLocal(calcularDASVencimento(a, m)))).toMatchInlineSnapshot(`
      [
        "2026-02-20",
        "2026-12-20",
        "2027-01-20",
      ]
    `)
  })
})

describe('DIFAL (engines/difal.ts)', () => {
  it('alíquota interestadual de SP para cada UF (nacional e importado)', () => {
    const ufs = Object.keys(TABELA_UF) as UF[]
    expect(ufs.map((uf) => `${uf}:${aliqInterestadual('SP', uf)}/${aliqInterestadual('SP', uf, true)}`).join(' ')).toMatchInlineSnapshot(`"AC:7/4 AL:7/4 AM:7/4 AP:7/4 BA:7/4 CE:7/4 DF:7/4 ES:7/4 GO:7/4 MA:7/4 MG:12/4 MS:7/4 MT:7/4 PA:7/4 PB:7/4 PE:7/4 PI:7/4 PR:12/4 RJ:12/4 RN:7/4 RO:7/4 RR:7/4 RS:12/4 SC:12/4 SE:7/4 SP:12/4 TO:7/4"`)
    expect([aliqInterestadual('BA', 'SP'), aliqInterestadual('GO', 'AM'), aliqInterestadual('RS', 'SC')]).toMatchInlineSnapshot(`
      [
        12,
        12,
        12,
      ]
    `)
  })

  it('DIFAL de uma venda de R$ 1.000 saindo de SP para cada UF', () => {
    const ufs = Object.keys(TABELA_UF) as UF[]
    const linhas = ufs.map((uf) => {
      const r = calcularDIFAL({ valorVenda: 1000, ufOrigem: 'SP', ufDestino: uf })
      return r ? `${uf} difal=${r2(r.difal)} fcp=${r2(r.fcpValor)} total=${r2(r.total)} ef=${r2(r.percentualEfetivo)}%` : `${uf} null`
    })
    expect(linhas).toMatchInlineSnapshot(`
      [
        "AC difal=100 fcp=20 total=120 ef=12%",
        "AL difal=100 fcp=20 total=120 ef=12%",
        "AM difal=130 fcp=20 total=150 ef=15%",
        "AP difal=110 fcp=20 total=130 ef=13%",
        "BA difal=120 fcp=20 total=140 ef=14%",
        "CE difal=110 fcp=20 total=130 ef=13%",
        "DF difal=110 fcp=20 total=130 ef=13%",
        "ES difal=100 fcp=20 total=120 ef=12%",
        "GO difal=100 fcp=20 total=120 ef=12%",
        "MA difal=150 fcp=20 total=170 ef=17%",
        "MG difal=60 fcp=20 total=80 ef=8%",
        "MS difal=100 fcp=20 total=120 ef=12%",
        "MT difal=100 fcp=20 total=120 ef=12%",
        "PA difal=100 fcp=20 total=120 ef=12%",
        "PB difal=110 fcp=20 total=130 ef=13%",
        "PE difal=110 fcp=20 total=130 ef=13%",
        "PI difal=140 fcp=20 total=160 ef=16%",
        "PR difal=70 fcp=20 total=90 ef=9%",
        "RJ difal=80 fcp=20 total=100 ef=10%",
        "RN difal=110 fcp=20 total=130 ef=13%",
        "RO difal=105 fcp=20 total=125 ef=12.5%",
        "RR difal=130 fcp=20 total=150 ef=15%",
        "RS difal=50 fcp=20 total=70 ef=7%",
        "SC difal=50 fcp=0 total=50 ef=5%",
        "SE difal=110 fcp=20 total=130 ef=13%",
        "SP null",
        "TO difal=110 fcp=20 total=130 ef=13%",
      ]
    `)
  })

  it('casos especiais: importado, mesma UF, valor zero, alíquota interna menor que a interestadual', () => {
    expect(arred(calcularDIFAL({ valorVenda: 259.9, ufOrigem: 'SP', ufDestino: 'MA', importado: true }))).toMatchInlineSnapshot(`
      {
        "aliqInterestadual": 4,
        "aliqInterna": 22,
        "baseCalculo": 259.9,
        "difal": 46.782,
        "fcp": 2,
        "fcpValor": 5.198,
        "percentualEfetivo": 20,
        "total": 51.98,
        "ufDestino": "MA",
        "ufOrigem": "SP",
        "valorVenda": 259.9,
      }
    `)
    expect(calcularDIFAL({ valorVenda: 100, ufOrigem: 'SP', ufDestino: 'SP' })).toBeNull()
    expect(calcularDIFAL({ valorVenda: 0, ufOrigem: 'SP', ufDestino: 'RJ' })).toBeNull()
    expect(arred(calcularDIFAL({ valorVenda: 100, ufOrigem: 'BA', ufDestino: 'SC' }))).toMatchInlineSnapshot(`
      {
        "aliqInterestadual": 12,
        "aliqInterna": 17,
        "baseCalculo": 100,
        "difal": 5,
        "fcp": 0,
        "fcpValor": 0,
        "percentualEfetivo": 5,
        "total": 5,
        "ufDestino": "SC",
        "ufOrigem": "BA",
        "valorVenda": 100,
      }
    `)
  })

  it('estimativa mensal da tela (taxa média fixa de 3,5%)', () => {
    expect([
      estimarDIFALMensal(100000, 40),
      estimarDIFALMensal(87543.21, 35),
      estimarDIFALMensal(0, 40),
      estimarDIFALMensal(50000, 100),
    ].map(arred)).toMatchInlineSnapshot(`
      [
        {
          "difalAnual": 16800,
          "difalEstimado": 1400,
          "vendaInterestadual": 40000,
        },
        {
          "difalAnual": 12868.8519,
          "difalEstimado": 1072.4043,
          "vendaInterestadual": 30640.1235,
        },
        {
          "difalAnual": 0,
          "difalEstimado": 0,
          "vendaInterestadual": 0,
        },
        {
          "difalAnual": 21000,
          "difalEstimado": 1750,
          "vendaInterestadual": 50000,
        },
      ]
    `)
  })
})

describe('Simulador de impostos (engines/impostos.ts)', () => {
  it('Simples Nacional: tabela de faturamento × RBT12 × anexo', () => {
    const anexos: AnexoSimples[] = ['comercio', 'industria', 'servicos3', 'servicos4', 'servicos5']
    const rbts = [0, 150000, 180000, 300000, 360000.005, 600000, 1500000, 3000000, 4500000, 4800000, 4800000.01]
    const linhas: string[] = []
    for (const anexo of anexos) {
      for (const rbt12 of rbts) {
        const r = calcularSimples({ faturamentoMes: 50000, rbt12, anexo })
        linhas.push(r.ok
          ? `${anexo} rbt=${rbt12} f${r.faixa} nom=${r.aliquotaNominal} ef=${r4(r.aliquotaEfetiva)} das=${r2(r.valorDAS)} prox=${r.proximaFaixa?.faixa ?? '-'} falta=${r2(r.valorParaProximaFaixa)} meses=${r.mesesParaProximaFaixa}`
          : `${anexo} rbt=${rbt12} ERRO ${r.erro}`)
      }
    }
    expect(linhas).toMatchInlineSnapshot(`
      [
        "comercio rbt=0 f3 nom=9.5 ef=7.19 das=3595 prox=4 falta=120000.01 meses=3",
        "comercio rbt=150000 f1 nom=4 ef=4 das=2000 prox=2 falta=30000.01 meses=1",
        "comercio rbt=180000 f1 nom=4 ef=4 das=2000 prox=2 falta=0.01 meses=1",
        "comercio rbt=300000 f2 nom=7.3 ef=5.32 das=2660 prox=3 falta=60000.01 meses=2",
        "comercio rbt=360000.005 ERRO Faixa não encontrada.",
        "comercio rbt=600000 f3 nom=9.5 ef=7.19 das=3595 prox=4 falta=120000.01 meses=3",
        "comercio rbt=1500000 f4 nom=10.7 ef=9.2 das=4600 prox=5 falta=300000.01 meses=7",
        "comercio rbt=3000000 f5 nom=14.3 ef=11.39 das=5695 prox=6 falta=600000.01 meses=13",
        "comercio rbt=4500000 f6 nom=19 ef=10.6 das=5300 prox=- falta=0 meses=null",
        "comercio rbt=4800000 f6 nom=19 ef=11.125 das=5562.5 prox=- falta=0 meses=null",
        "comercio rbt=4800000.01 ERRO Faturamento acima do limite do Simples Nacional (R$ 4,8 milhões).",
        "industria rbt=0 f3 nom=10 ef=7.69 das=3845 prox=4 falta=120000.01 meses=3",
        "industria rbt=150000 f1 nom=4.5 ef=4.5 das=2250 prox=2 falta=30000.01 meses=1",
        "industria rbt=180000 f1 nom=4.5 ef=4.5 das=2250 prox=2 falta=0.01 meses=1",
        "industria rbt=300000 f2 nom=7.8 ef=5.82 das=2910 prox=3 falta=60000.01 meses=2",
        "industria rbt=360000.005 ERRO Faixa não encontrada.",
        "industria rbt=600000 f3 nom=10 ef=7.69 das=3845 prox=4 falta=120000.01 meses=3",
        "industria rbt=1500000 f4 nom=11.2 ef=9.7 das=4850 prox=5 falta=300000.01 meses=7",
        "industria rbt=3000000 f5 nom=14.7 ef=11.85 das=5925 prox=6 falta=600000.01 meses=13",
        "industria rbt=4500000 f6 nom=30 ef=14 das=7000 prox=- falta=0 meses=null",
        "industria rbt=4800000 f6 nom=30 ef=15 das=7500 prox=- falta=0 meses=null",
        "industria rbt=4800000.01 ERRO Faturamento acima do limite do Simples Nacional (R$ 4,8 milhões).",
        "servicos3 rbt=0 f3 nom=13.5 ef=10.56 das=5280 prox=4 falta=120000.01 meses=3",
        "servicos3 rbt=150000 f1 nom=6 ef=6 das=3000 prox=2 falta=30000.01 meses=1",
        "servicos3 rbt=180000 f1 nom=6 ef=6 das=3000 prox=2 falta=0.01 meses=1",
        "servicos3 rbt=300000 f2 nom=11.2 ef=8.08 das=4040 prox=3 falta=60000.01 meses=2",
        "servicos3 rbt=360000.005 ERRO Faixa não encontrada.",
        "servicos3 rbt=600000 f3 nom=13.5 ef=10.56 das=5280 prox=4 falta=120000.01 meses=3",
        "servicos3 rbt=1500000 f4 nom=16 ef=13.624 das=6812 prox=5 falta=300000.01 meses=7",
        "servicos3 rbt=3000000 f5 nom=21 ef=16.812 das=8406 prox=6 falta=600000.01 meses=13",
        "servicos3 rbt=4500000 f6 nom=33 ef=18.6 das=9300 prox=- falta=0 meses=null",
        "servicos3 rbt=4800000 f6 nom=33 ef=19.5 das=9750 prox=- falta=0 meses=null",
        "servicos3 rbt=4800000.01 ERRO Faturamento acima do limite do Simples Nacional (R$ 4,8 milhões).",
        "servicos4 rbt=0 f3 nom=10.2 ef=8.13 das=4065 prox=4 falta=120000.01 meses=3",
        "servicos4 rbt=150000 f1 nom=4.5 ef=4.5 das=2250 prox=2 falta=30000.01 meses=1",
        "servicos4 rbt=180000 f1 nom=4.5 ef=4.5 das=2250 prox=2 falta=0.01 meses=1",
        "servicos4 rbt=300000 f2 nom=9 ef=6.3 das=3150 prox=3 falta=60000.01 meses=2",
        "servicos4 rbt=360000.005 ERRO Faixa não encontrada.",
        "servicos4 rbt=600000 f3 nom=10.2 ef=8.13 das=4065 prox=4 falta=120000.01 meses=3",
        "servicos4 rbt=1500000 f4 nom=14 ef=11.348 das=5674 prox=5 falta=300000.01 meses=7",
        "servicos4 rbt=3000000 f5 nom=22 ef=15.874 das=7937 prox=6 falta=600000.01 meses=13",
        "servicos4 rbt=4500000 f6 nom=33 ef=14.6 das=7300 prox=- falta=0 meses=null",
        "servicos4 rbt=4800000 f6 nom=33 ef=15.75 das=7875 prox=- falta=0 meses=null",
        "servicos4 rbt=4800000.01 ERRO Faturamento acima do limite do Simples Nacional (R$ 4,8 milhões).",
        "servicos5 rbt=0 f3 nom=19.5 ef=17.85 das=8925 prox=4 falta=120000.01 meses=3",
        "servicos5 rbt=150000 f1 nom=15.5 ef=15.5 das=7750 prox=2 falta=30000.01 meses=1",
        "servicos5 rbt=180000 f1 nom=15.5 ef=15.5 das=7750 prox=2 falta=0.01 meses=1",
        "servicos5 rbt=300000 f2 nom=18 ef=16.5 das=8250 prox=3 falta=60000.01 meses=2",
        "servicos5 rbt=360000.005 ERRO Faixa não encontrada.",
        "servicos5 rbt=600000 f3 nom=19.5 ef=17.85 das=8925 prox=4 falta=120000.01 meses=3",
        "servicos5 rbt=1500000 f4 nom=20.5 ef=19.36 das=9680 prox=5 falta=300000.01 meses=7",
        "servicos5 rbt=3000000 f5 nom=23 ef=20.93 das=10465 prox=6 falta=600000.01 meses=13",
        "servicos5 rbt=4500000 f6 nom=30.5 ef=18.5 das=9250 prox=- falta=0 meses=null",
        "servicos5 rbt=4800000 f6 nom=30.5 ef=19.25 das=9625 prox=- falta=0 meses=null",
        "servicos5 rbt=4800000.01 ERRO Faturamento acima do limite do Simples Nacional (R$ 4,8 milhões).",
      ]
    `)
    expect(calcularSimples({ faturamentoMes: 0, rbt12: 100000, anexo: 'comercio' })).toMatchInlineSnapshot(`
      {
        "erro": "Informe o faturamento do mês.",
        "ok": false,
      }
    `)
  })

  it('Lucro Presumido', () => {
    expect([
      calcularPresumido({ faturamento: 100000, atividade: 'comercio' }),
      calcularPresumido({ faturamento: 300000, atividade: 'comercio' }),
      calcularPresumido({ faturamento: 100000, atividade: 'servicos' }),
      calcularPresumido({ faturamento: 0, atividade: 'comercio' }),
    ].map(arred)).toMatchInlineSnapshot(`
      [
        {
          "adicionalIRPJ": 0,
          "basePresuncaoCSLL": 12000,
          "basePresuncaoIRPJ": 8000,
          "cargaEfetiva": 5.93,
          "faturamento": 100000,
          "lucroPosImpostos": 94070,
          "totalCOFINS": 3000,
          "totalCSLL": 1080,
          "totalIRPJ": 1200,
          "totalImpostos": 5930,
          "totalPIS": 650,
        },
        {
          "adicionalIRPJ": 400,
          "basePresuncaoCSLL": 36000,
          "basePresuncaoIRPJ": 24000,
          "cargaEfetiva": 6.0633,
          "faturamento": 300000,
          "lucroPosImpostos": 281810,
          "totalCOFINS": 9000,
          "totalCSLL": 3240,
          "totalIRPJ": 3600,
          "totalImpostos": 18190,
          "totalPIS": 1950,
        },
        {
          "adicionalIRPJ": 1200,
          "basePresuncaoCSLL": 32000,
          "basePresuncaoIRPJ": 32000,
          "cargaEfetiva": 12.53,
          "faturamento": 100000,
          "lucroPosImpostos": 87470,
          "totalCOFINS": 3000,
          "totalCSLL": 2880,
          "totalIRPJ": 4800,
          "totalImpostos": 12530,
          "totalPIS": 650,
        },
        {
          "adicionalIRPJ": 0,
          "basePresuncaoCSLL": 0,
          "basePresuncaoIRPJ": 0,
          "cargaEfetiva": 0,
          "faturamento": 0,
          "lucroPosImpostos": 0,
          "totalCOFINS": 0,
          "totalCSLL": 0,
          "totalIRPJ": 0,
          "totalImpostos": 0,
          "totalPIS": 0,
        },
      ]
    `)
  })

  it('Lucro Real', () => {
    expect([
      calcularLucroReal({ faturamento: 100000, cmv: 40000, despesas: 30000 }),
      calcularLucroReal({ faturamento: 300000, cmv: 120000, despesas: 50000, prejuizoAcumulado: 100000, valorImportacoes: 80000 }),
      calcularLucroReal({ faturamento: 50000, cmv: 40000, despesas: 20000, prejuizoAcumulado: 5000 }),
      calcularLucroReal({ faturamento: 10000, cmv: 5000, despesas: 1000, valorImportacoes: 500000 }),
    ].map(arred)).toMatchInlineSnapshot(`
      [
        {
          "adicionalIRPJ": 1000,
          "cargaEfetiva": 17.45,
          "cmv": 40000,
          "cofinsBruto": 7600,
          "creditoCOFINS": 0,
          "creditoPIS": 0,
          "despesas": 30000,
          "despesasTotais": 30000,
          "faturamento": 100000,
          "lucroAjustado": 30000,
          "lucroBruto": 60000,
          "lucroLiquido": 30000,
          "pisBruto": 1650,
          "prejuizoCompensado": 0,
          "resultadoFinal": 12550,
          "totalCOFINS": 7600,
          "totalCSLL": 2700,
          "totalIRPJ": 4500,
          "totalImpostos": 17450,
          "totalPIS": 1650,
        },
        {
          "adicionalIRPJ": 7100,
          "cargaEfetiva": 15.7633,
          "cmv": 120000,
          "cofinsBruto": 22800,
          "creditoCOFINS": 7720,
          "creditoPIS": 1680,
          "despesas": 50000,
          "despesasTotais": 50000,
          "faturamento": 300000,
          "lucroAjustado": 91000,
          "lucroBruto": 180000,
          "lucroLiquido": 130000,
          "pisBruto": 4950,
          "prejuizoCompensado": 39000,
          "resultadoFinal": 82710,
          "totalCOFINS": 15080,
          "totalCSLL": 8190,
          "totalIRPJ": 13650,
          "totalImpostos": 47290,
          "totalPIS": 3270,
        },
        {
          "adicionalIRPJ": 0,
          "cargaEfetiva": 9.25,
          "cmv": 40000,
          "cofinsBruto": 3800,
          "creditoCOFINS": 0,
          "creditoPIS": 0,
          "despesas": 20000,
          "despesasTotais": 20000,
          "faturamento": 50000,
          "lucroAjustado": 0,
          "lucroBruto": 10000,
          "lucroLiquido": -10000,
          "pisBruto": 825,
          "prejuizoCompensado": 0,
          "resultadoFinal": -14625,
          "totalCOFINS": 3800,
          "totalCSLL": 0,
          "totalIRPJ": 0,
          "totalImpostos": 4625,
          "totalPIS": 825,
        },
        {
          "adicionalIRPJ": 0,
          "cargaEfetiva": 9.6,
          "cmv": 5000,
          "cofinsBruto": 760,
          "creditoCOFINS": 48250,
          "creditoPIS": 10500,
          "despesas": 1000,
          "despesasTotais": 1000,
          "faturamento": 10000,
          "lucroAjustado": 4000,
          "lucroBruto": 5000,
          "lucroLiquido": 4000,
          "pisBruto": 165,
          "prejuizoCompensado": 0,
          "resultadoFinal": 3040,
          "totalCOFINS": 0,
          "totalCSLL": 360,
          "totalIRPJ": 600,
          "totalImpostos": 960,
          "totalPIS": 0,
        },
      ]
    `)
  })

  it('Comparador de regimes', () => {
    expect([
      comparar({ faturamento: 100000, rbt12: 1200000, anexo: 'comercio', atividade: 'comercio', cmv: 40000, despesas: 30000 }),
      comparar({ faturamento: 400000, rbt12: 4700000, anexo: 'comercio', atividade: 'comercio', cmv: 200000, despesas: 120000, valorImportacoes: 150000 }),
      comparar({ faturamento: 500000, rbt12: 6000000, anexo: 'comercio', atividade: 'comercio', cmv: 300000, despesas: 100000 }),
    ].map(arred)).toMatchInlineSnapshot(`
      [
        {
          "economiaVsMelhor": {
            "lucroReal": 11520,
            "presumido": 0,
            "simples": 2895,
          },
          "lucroReal": {
            "cargaEfetiva": 17.45,
            "totalImpostos": 17450,
          },
          "melhorRegime": "presumido",
          "presumido": {
            "cargaEfetiva": 5.93,
            "totalImpostos": 5930,
          },
          "simples": {
            "aliquotaEfetiva": 8.825,
            "cargaEfetiva": 8.825,
            "totalImpostos": 8825,
          },
        },
        {
          "economiaVsMelhor": {
            "lucroReal": 19655,
            "presumido": 0,
            "simples": 18909.7872,
          },
          "lucroReal": {
            "cargaEfetiva": 11.1437,
            "totalImpostos": 44575,
          },
          "melhorRegime": "presumido",
          "presumido": {
            "cargaEfetiva": 6.23,
            "totalImpostos": 24920,
          },
          "simples": {
            "aliquotaEfetiva": 10.9574,
            "cargaEfetiva": 10.9574,
            "totalImpostos": 43829.7872,
          },
        },
        {
          "economiaVsMelhor": {
            "lucroReal": 46600,
            "presumido": 0,
            "simples": null,
          },
          "lucroReal": {
            "cargaEfetiva": 15.65,
            "totalImpostos": 78250,
          },
          "melhorRegime": "presumido",
          "presumido": {
            "cargaEfetiva": 6.33,
            "totalImpostos": 31650,
          },
          "simples": null,
        },
      ]
    `)
  })
})
