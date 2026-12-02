// Parte pura de recalcularMes (actions/finance.ts): monta a configuração do mês e
// calcula o que é gravado em faturamento_mes. Extraída na B-09 sem mudar nenhuma conta
// (tests/caracterizacao-recalculo-mes.test.ts), para ser usada também pelo script
// só-leitura scripts/central/conferir-numeros.ts.
import { calcularKPIs, calcularDASVencimento, type LancamentoRaw, type FinanceConfig } from './finance'

// Normaliza alíquota para decimal (0.06 = 6%) independente de como foi salva
export function toDecimalAliq(v: number): number {
  return v > 1 ? v / 100 : v
}

export type EmpresaAliquota = { aliquota_simples: number } | null
export type FinanceConfigLinha = {
  percentual_dlr_socio: number
  percentual_reinvestimento: number
  formula_previdencia: string
} | null

// Configuração base do ano (antes dos ajustes do mês), como getConfig sempre montou.
export function montarConfigBase(empresa: EmpresaAliquota, finConfig: FinanceConfigLinha): FinanceConfig {
  return {
    aliquota_simples: toDecimalAliq(empresa?.aliquota_simples ?? 6),
    percentual_dlr_socio: finConfig?.percentual_dlr_socio ?? 0.5,
    percentual_reinvestimento: finConfig?.percentual_reinvestimento ?? 0.5,
    formula_previdencia: finConfig?.formula_previdencia ?? 'PRO_LABORE*0.20+LUCRO_BRUTO*0.11',
    dias_no_mes: 30,
    meta_mes: 0,
    // dlr_modo e dlr_valor_fixo NÃO existem em finance_config (são per-mês em faturamento_mes)
    // Deixamos undefined para que calcularKPIs use o padrão: percentual_dlr_socio
  }
}

export type LancamentoDoMes = {
  tipo: string
  categoria: string
  canal: string | null
  valor: number
  data: Date
  descricao: string
}

export type FaturamentoMesConfig = {
  aliquota_simples: number
  meta_mes: number
  dias_no_mes: number
  dias_com_venda: number
  dlr_modo: string | null
  dlr_percentual_custom: number | null
  dlr_valor_fixo: number | null
  das_valor_real: number | null
  das_status: string | null
} | null

// Recebe a config base já montada (é alterada aqui, como no código original).
export function calcularGravacaoMes(
  lancamentos: LancamentoDoMes[],
  fat: FaturamentoMesConfig,
  config: FinanceConfig,
  ano: number,
  mes: number,
  diaAtual: number = new Date().getDate(),
) {
  if (fat) {
    config.aliquota_simples = toDecimalAliq(fat.aliquota_simples)
    config.meta_mes = fat.meta_mes
    config.dias_no_mes = fat.dias_no_mes
    // Override por mês: propaga modo, percentual custom e valor fixo do mês para o engine
    config.dlr_modo = (fat.dlr_modo as 'PERCENTUAL' | 'FIXO') ?? 'PERCENTUAL'
    config.dlr_percentual_custom = fat.dlr_percentual_custom
    config.dlr_valor_fixo = fat.dlr_valor_fixo
    // DAS real: só substitui a estimativa no cálculo do lucro depois de pago
    config.das_valor_real = fat.das_status === 'PAGO' ? fat.das_valor_real : null
  }

  // ── Parse total_pedidos das descrições dos lançamentos de receita ──────
  // Cada importação de marketplace salva: "X pedidos" na descrição da receita.
  // Isso garante que ticket_medio = receita_total / total_pedidos (correto).
  const PEDIDOS_REGEX = /(\d+)\s+pedidos?/i
  let total_pedidos = 0
  lancamentos.forEach(l => {
    if (l.tipo === 'RECEITA' && l.canal) {
      const m = l.descricao.match(PEDIDOS_REGEX)
      if (m) total_pedidos += parseInt(m[1])
    }
  })
  if (total_pedidos > 0) config.total_pedidos = total_pedidos

  const raw: LancamentoRaw[] = lancamentos.map((l) => ({
    tipo: l.tipo,
    categoria: l.categoria,
    canal: l.canal,
    valor: l.valor,
    data: l.data,
  }))

  const kpis = calcularKPIs(raw, config, diaAtual)
  const vencimento = calcularDASVencimento(ano, mes)


  return {
      receita_total: kpis.receita_total,
      receita_ml: kpis.receita_ml,
      receita_magalu: kpis.receita_magalu,
      receita_casas_bahia: kpis.receita_casas_bahia,
      receita_amazon: kpis.receita_amazon,
      receita_shopee: kpis.receita_shopee,
      receita_tiktok: kpis.receita_tiktok,
      receita_presencial: kpis.receita_presencial,
      receita_outros: kpis.receita_outros,
      desp_armazenagem: kpis.desp_armazenagem,
      desp_ads_ml: kpis.desp_ads_ml,
      desp_ads_outros: kpis.desp_ads_outros,
      desp_custo_produtos: kpis.desp_custo_produtos,
      desp_tarifas: kpis.desp_tarifas,
      desp_frete: kpis.desp_frete,
      desp_fatura_ml: kpis.desp_fatura_ml,
      desp_outras_taxas: kpis.desp_outras_taxas,
      desp_outras: kpis.desp_outras,
      das_valor_calc: kpis.das_valor_calc,
      das_vencimento: vencimento,
      desp_pro_labore: kpis.desp_pro_labore,
      desp_inss: kpis.desp_inss,
      desp_contabilidade: kpis.desp_contabilidade,
      desp_erp: kpis.desp_erp,
      desp_emprestimo: kpis.desp_emprestimo,
      desp_aluguel: kpis.desp_aluguel,
      desp_pagina_ml: kpis.desp_pagina_ml,
      desp_previdencia_privada: kpis.desp_previdencia_privada,
      desp_fixas_outras: kpis.desp_fixas_outras,
      ticket_medio: kpis.ticket_medio,
      lucro_bruto: kpis.lucro_bruto,
      lucro_liquido: kpis.lucro_liquido,
      margem_contribuicao: kpis.margem_contribuicao,
      break_even: kpis.break_even,
      roas_atual: kpis.roas_atual,
      dlr_socio: kpis.dlr_socio,
      reinvestimento: kpis.reinvestimento,
      // dias_com_venda: calculado abaixo.
      // Canais consolidados (ML, Shopee, Magalu, TikTok, Avulsas) salvam 1 lançamento
      // com data 01/mês — se há receita deles, cobrem o mês inteiro → dias_no_mes.
      // Amazon salva o count real de dias. Usamos o maior entre os dois.
      dias_com_venda: (() => {
        const temConsolidado = lancamentos.some(l =>
          l.tipo === 'RECEITA' &&
          /\[ML\]|\[Shopee\]|\[Magalu\]|\[TikTok\]|\[Avulsas\]|ML Import/.test(l.descricao)
        )
        const diasAmazon = fat?.dias_com_venda ?? 0
        if (temConsolidado) return fat?.dias_no_mes ?? 30
        return diasAmazon > 1 ? diasAmazon : (fat?.dias_no_mes ?? 30)
      })(),
  }
}
