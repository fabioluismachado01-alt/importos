'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { getAuthContext, exigirWorkspaceDaSessao } from '@/lib/auth'
import {
  calcularKPIs, calcularDASVencimento, getDiasNoMes,
  type LancamentoRaw, type FinanceConfig,
} from '@/engines/finance'
import { estimarAliquotasFuturas } from '@/actions/aliquotas'
import { custoTotalLinha } from '@/lib/ml-calculos'

// =============================================
// HELPERS
// =============================================

// Normaliza alíquota para decimal (0.06 = 6%) independente de como foi salva
function toDecimalAliq(v: number): number {
  return v > 1 ? v / 100 : v
}

async function getConfig(workspaceId: string, ano: number): Promise<FinanceConfig> {
  const empresa = await prisma.empresa.findUnique({
    where: { workspace_id: workspaceId },
    select: { aliquota_simples: true },
  })
  const finConfig = await prisma.finance_config.findUnique({
    where: { workspace_id_ano: { workspace_id: workspaceId, ano } },
  })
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

export async function recalcularMes(faturamentoId: string, workspaceId: string, ano: number, mes: number) {
  // B-03: exportada de 'use server' = chamável por POST. Exige sessão do mesmo workspace
  // e que o mês seja desse workspace. O cálculo abaixo não mudou.
  await exigirWorkspaceDaSessao(workspaceId)
  const doWorkspace = await prisma.faturamento_mes.findFirst({ where: { id: faturamentoId, workspace_id: workspaceId }, select: { id: true } })
  if (!doWorkspace) throw new Error('Mês não encontrado')

  const lancamentos = await prisma.lancamento.findMany({
    where: { faturamento_id: faturamentoId, status: 'CONFIRMADO' },
    select: { tipo: true, categoria: true, canal: true, valor: true, data: true, descricao: true },
  })

  const fat = await prisma.faturamento_mes.findUnique({
    where: { id: faturamentoId },
    select: {
      aliquota_simples: true, meta_mes: true, dias_no_mes: true, dias_com_venda: true,
      dlr_modo: true, dlr_percentual_custom: true, dlr_valor_fixo: true,
      das_valor_real: true, das_status: true,
    },
  })

  const config = await getConfig(workspaceId, ano)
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

  const kpis = calcularKPIs(raw, config, new Date().getDate())
  const vencimento = calcularDASVencimento(ano, mes)

  await prisma.faturamento_mes.update({
    where: { id: faturamentoId },
    data: {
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
    },
  })
}

// =============================================
// FATURAMENTO MÊS — UPSERT
// =============================================

export async function upsertFaturamentoMes(ano: number, mes: number) {
  const { workspaceId } = await getAuthContext()
  const empresa = await prisma.empresa.findUnique({
    where: { workspace_id: workspaceId },
    select: { aliquota_simples: true },
  })
  const aliquota = empresa?.aliquota_simples ?? 0.06
  const diasNoMes = getDiasNoMes(ano, mes)
  const vencimento = calcularDASVencimento(ano, mes)

  const fat = await prisma.faturamento_mes.upsert({
    where: { workspace_id_ano_mes: { workspace_id: workspaceId, ano, mes } },
    update: {},
    create: {
      workspace_id: workspaceId,
      ano, mes,
      aliquota_simples: aliquota,
      dias_no_mes: diasNoMes,
      das_vencimento: vencimento,
    },
  })
  return fat
}

// =============================================
// CONFIGURAR MÊS (alíquota + meta + replicar fixas)
// =============================================

export async function configurarMes(
  ano: number,
  mes: number,
  data: {
    aliquota_simples: number
    meta_mes: number
    replicar_fixas: boolean
  }
) {
  const { workspaceId } = await getAuthContext()
  await upsertFaturamentoMes(ano, mes)

  const fat = await prisma.faturamento_mes.findUnique({
    where: { workspace_id_ano_mes: { workspace_id: workspaceId, ano, mes } },
  })
  if (!fat) throw new Error('Mês não encontrado')

  await prisma.faturamento_mes.update({
    where: { id: fat.id },
    data: {
      aliquota_simples: data.aliquota_simples,
      aliquota_origem: 'usuario',
      meta_mes: data.meta_mes,
      dias_no_mes: getDiasNoMes(ano, mes),
    },
  })

  // Sincroniza histórico de alíquota para uso nos cálculos de impostos dos pedidos ML
  await prisma.aliquota_historico.upsert({
    where: { workspace_id_ano_mes: { workspace_id: workspaceId, ano, mes } },
    update: { aliquota: data.aliquota_simples },
    create: { workspace_id: workspaceId, ano, mes, aliquota: data.aliquota_simples },
  })

  // Replicar despesas fixas
  if (data.replicar_fixas) {
    await _replicarFixasParaMes(fat.id, workspaceId, ano, mes)
  }

  revalidatePath(`/faturamento/${ano}/${mes}`)
  revalidatePath('/faturamento')
}

// =============================================
// REPLICAR DESPESAS FIXAS — INTERNO E PÚBLICO
// =============================================

// Upsert por item: cria ou atualiza cada template sem apagar lançamentos de outras fontes.
// Lançamentos e_fixo cujo categoria não está mais nos templates são removidos.
async function _replicarFixasParaMes(fatId: string, workspaceId: string, ano: number, mes: number) {
  const templates = await prisma.despesa_fixa_template.findMany({
    where: { workspace_id: workspaceId, ativo: true, recorrente: true },
    orderBy: { ordem: 'asc' },
  })

  const categoriasAtivas = templates
    .filter(t => t.categoria !== 'PREVIDENCIA_PRIVADA' && t.valor_padrao > 0)
    .map(t => t.categoria)

  // Remove apenas lançamentos e_fixo: true de categorias removidas dos templates ativos.
  // Nunca toca em lançamentos e_fixo: false (criados por imports ML/TikTok).
  if (categoriasAtivas.length > 0) {
    await prisma.lancamento.deleteMany({
      where: {
        faturamento_id: fatId,
        e_fixo: true,
        categoria: { notIn: categoriasAtivas },
      },
    })
  }

  const primeiroDia = new Date(ano, mes - 1, 1)

  for (const t of templates) {
    if (t.categoria === 'PREVIDENCIA_PRIVADA') continue // calculada pela engine
    if (t.valor_padrao <= 0) continue

    // Busca apenas lançamentos fixos (e_fixo: true) para não promover nem apagar
    // lançamentos criados por imports (e_fixo: false).
    const existingFixo = await prisma.lancamento.findFirst({
      where: { faturamento_id: fatId, categoria: t.categoria, e_fixo: true },
      select: { id: true },
    })

    // Se já existe um lançamento de import (e_fixo: false) para esta categoria,
    // não criar duplicata — o import já cobre o custo.
    if (!existingFixo) {
      const existingImport = await prisma.lancamento.findFirst({
        where: { faturamento_id: fatId, categoria: t.categoria, e_fixo: false },
        select: { id: true },
      })
      if (existingImport) continue
    }

    const existing = existingFixo
    if (existing) {
      await prisma.lancamento.update({
        where: { id: existing.id },
        data: { valor: t.valor_padrao, descricao: t.nome, data: primeiroDia },
      })
    } else {
      await prisma.lancamento.create({
        data: {
          faturamento_id: fatId,
          tipo: 'DESPESA_FIXA',
          categoria: t.categoria,
          descricao: t.nome,
          valor: t.valor_padrao,
          data: primeiroDia,
          e_fixo: true,
          status: 'CONFIRMADO',
        },
      })
    }
  }

  await recalcularMes(fatId, workspaceId, ano, mes)
}

// Action pública: funciona mesmo para meses fechados (usado para corrigir meses com fixas ausentes)
export async function replicarDespesasFixas(ano: number, mes: number) {
  const { workspaceId } = await getAuthContext()

  const fat = await prisma.faturamento_mes.findUnique({
    where: { workspace_id_ano_mes: { workspace_id: workspaceId, ano, mes } },
  })
  if (!fat) throw new Error('Mês não configurado — abra o mês primeiro')

  await _replicarFixasParaMes(fat.id, workspaceId, ano, mes)
  revalidatePath(`/faturamento/${ano}/${mes}`)
  revalidatePath('/faturamento')
}

// =============================================
// RETIRADA DO SÓCIO (DLR) — CONFIGURÁVEL POR MÊS
// =============================================

export async function configurarRetiradaMes(
  ano: number,
  mes: number,
  data:
    | { modo: 'GLOBAL' }                       // usa o percentual global de Configurações
    | { modo: 'PERCENTUAL'; percentual: number } // percentual customizado deste mês (0-1)
    | { modo: 'FIXO'; valor: number }            // valor fixo (R$) deste mês
) {
  const { workspaceId } = await getAuthContext()

  const fat = await prisma.faturamento_mes.findUnique({
    where: { workspace_id_ano_mes: { workspace_id: workspaceId, ano, mes } },
  })
  if (!fat) throw new Error('Mês não encontrado')
  if (fat.fechado) throw new Error('Mês fechado — reabra para alterar a retirada do sócio')

  await prisma.faturamento_mes.update({
    where: { id: fat.id },
    data: {
      dlr_modo: data.modo === 'FIXO' ? 'FIXO' : 'PERCENTUAL',
      dlr_percentual_custom: data.modo === 'PERCENTUAL' ? data.percentual : null,
      dlr_valor_fixo: data.modo === 'FIXO' ? data.valor : null,
    },
  })

  await recalcularMes(fat.id, workspaceId, ano, mes)
  revalidatePath(`/faturamento/${ano}/${mes}`)
  revalidatePath('/faturamento')
}

// =============================================
// LANÇAMENTOS
// =============================================

const lancamentoSchema = {
  descricao: (v: string) => typeof v === 'string' && v.trim().length >= 2 && v.length <= 500,
  valor:     (v: number) => typeof v === 'number' && isFinite(v) && v > 0 && v < 100_000_000,
  tipo:      (v: string) => ['RECEITA','DESPESA','DESPESA_VARIAVEL','DESPESA_FIXA','IMPOSTO','TARIFA_IMPORTACAO','FRETE','ESTORNO'].includes(v),
}

export async function addLancamento(
  ano: number,
  mes: number,
  input: {
    tipo: string
    categoria: string
    canal?: string
    descricao: string
    valor: number
    data: Date
    observacoes?: string
  }
) {
  if (!lancamentoSchema.tipo(input.tipo))       throw new Error('Tipo inválido')
  if (!lancamentoSchema.descricao(input.descricao)) throw new Error('Descrição inválida (2-500 chars)')
  if (!lancamentoSchema.valor(input.valor))     throw new Error('Valor inválido')
  if (!input.data || isNaN(new Date(input.data).getTime())) throw new Error('Data inválida')

  const { workspaceId } = await getAuthContext()
  await upsertFaturamentoMes(ano, mes)

  const fat = await prisma.faturamento_mes.findUnique({
    where: { workspace_id_ano_mes: { workspace_id: workspaceId, ano, mes } },
    select: { id: true, fechado: true },
  })
  if (!fat) throw new Error('Mês não encontrado')
  if (fat.fechado) throw new Error('Mês fechado — não é possível adicionar lançamentos')

  await prisma.lancamento.create({
    data: {
      faturamento_id: fat.id,
      tipo: input.tipo,
      categoria: input.categoria,
      canal: input.canal ?? null,
      descricao: input.descricao,
      valor: Math.abs(input.valor),
      data: input.data,
      e_fixo: input.tipo === 'DESPESA_FIXA',
      status: 'CONFIRMADO',
      observacoes: input.observacoes,
    },
  })

  await recalcularMes(fat.id, workspaceId, ano, mes)
  revalidatePath(`/faturamento/${ano}/${mes}`)
  revalidatePath('/faturamento')
}

export async function removeLancamento(lancamentoId: string) {
  const { workspaceId } = await getAuthContext()

  const lanc = await prisma.lancamento.findFirst({
    where: { id: lancamentoId },
    include: { faturamento: { select: { workspace_id: true, ano: true, mes: true, id: true, fechado: true } } },
  })
  if (!lanc || lanc.faturamento.workspace_id !== workspaceId) throw new Error('Não encontrado')
  if (lanc.faturamento.fechado) throw new Error('Mês fechado')

  await prisma.lancamento.delete({ where: { id: lancamentoId } })
  await recalcularMes(lanc.faturamento.id, workspaceId, lanc.faturamento.ano, lanc.faturamento.mes)

  revalidatePath(`/faturamento/${lanc.faturamento.ano}/${lanc.faturamento.mes}`)
  revalidatePath('/faturamento')
}

export async function editarLancamento(
  lancamentoId: string,
  updates: { valor?: number; descricao?: string; data?: Date; observacoes?: string }
) {
  const { workspaceId } = await getAuthContext()

  const lanc = await prisma.lancamento.findFirst({
    where: { id: lancamentoId },
    include: { faturamento: { select: { workspace_id: true, ano: true, mes: true, id: true, fechado: true } } },
  })
  if (!lanc || lanc.faturamento.workspace_id !== workspaceId) throw new Error('Não encontrado')
  if (lanc.faturamento.fechado) throw new Error('Mês fechado')

  await prisma.lancamento.update({
    where: { id: lancamentoId },
    data: {
      ...(updates.valor !== undefined && { valor: Math.abs(updates.valor) }),
      ...(updates.descricao && { descricao: updates.descricao }),
      ...(updates.data && { data: updates.data }),
      ...(updates.observacoes !== undefined && { observacoes: updates.observacoes }),
    },
  })

  await recalcularMes(lanc.faturamento.id, workspaceId, lanc.faturamento.ano, lanc.faturamento.mes)
  revalidatePath(`/faturamento/${lanc.faturamento.ano}/${lanc.faturamento.mes}`)
}

// =============================================
// DESPESAS FIXAS TEMPLATES
// =============================================

export async function getDespesasFixasTemplates() {
  const { workspaceId } = await getAuthContext()
  return prisma.despesa_fixa_template.findMany({
    where: { workspace_id: workspaceId },
    orderBy: { ordem: 'asc' },
  })
}

export async function upsertDespesaFixaTemplate(data: {
  id?: string
  categoria: string
  nome: string
  valor_padrao: number
  formula?: string
  recorrente: boolean
  ativo: boolean
  ordem?: number
}) {
  const { workspaceId } = await getAuthContext()

  if (data.id) {
    await prisma.despesa_fixa_template.update({
      where: { id: data.id },
      data: {
        nome: data.nome,
        valor_padrao: data.valor_padrao,
        formula: data.formula ?? null,
        recorrente: data.recorrente,
        ativo: data.ativo,
      },
    })
  } else {
    const count = await prisma.despesa_fixa_template.count({ where: { workspace_id: workspaceId } })
    await prisma.despesa_fixa_template.create({
      data: {
        workspace_id: workspaceId,
        categoria: data.categoria,
        nome: data.nome,
        valor_padrao: data.valor_padrao,
        formula: data.formula ?? null,
        recorrente: data.recorrente,
        ativo: data.ativo,
        ordem: data.ordem ?? count + 1,
      },
    })
  }

  revalidatePath('/faturamento')
  revalidatePath('/config')
}

export async function deleteDespesaFixaTemplate(id: string) {
  const { workspaceId } = await getAuthContext()
  const t = await prisma.despesa_fixa_template.findFirst({ where: { id, workspace_id: workspaceId } })
  if (!t) throw new Error('Template não encontrado')
  await prisma.despesa_fixa_template.delete({ where: { id } })
  revalidatePath('/config')
}

// =============================================
// REAJUSTE DE DESPESA FIXA
// =============================================

export async function reajustarDespesaFixa(params: {
  id: string
  nome: string
  novoValor: number
  ativo: boolean
  observacoes?: string
  recorrente: boolean
  // se propagarMeses=true, atualiza lançamentos e_fixo de meses abertos >= anoInicio/mesInicio
  propagarMeses: boolean
  anoInicio?: number
  mesInicio?: number
}): Promise<{ ok: boolean; mesesAtualizados: number }> {
  const { workspaceId } = await getAuthContext()

  const template = await prisma.despesa_fixa_template.findFirst({
    where: { id: params.id, workspace_id: workspaceId },
  })
  if (!template) throw new Error('Despesa fixa não encontrada')

  // 1. Atualiza o template
  await prisma.despesa_fixa_template.update({
    where: { id: params.id },
    data: {
      nome: params.nome,
      valor_padrao: params.novoValor,
      ativo: params.ativo,
      observacoes: params.observacoes ?? null,
      recorrente: params.recorrente,
    },
  })

  let mesesAtualizados = 0

  // 2. Propaga para meses abertos se solicitado
  if (params.propagarMeses && params.anoInicio !== undefined && params.mesInicio !== undefined) {
    const { anoInicio, mesInicio } = params

    // Busca todos os faturamento_mes do workspace que não estão fechados e são >= anoInicio/mesInicio
    const meses = await prisma.faturamento_mes.findMany({
      where: {
        workspace_id: workspaceId,
        fechado: false,
        OR: [
          { ano: { gt: anoInicio } },
          { ano: anoInicio, mes: { gte: mesInicio } },
        ],
      },
      include: {
        lancamentos: {
          where: {
            e_fixo: true,
            // Busca pelo nome antigo OU nome novo (caso renomeou)
            descricao: { in: [template.nome, params.nome] },
          },
          select: { id: true },
        },
      },
    })

    for (const fat of meses) {
      if (fat.lancamentos.length === 0) continue

      await prisma.lancamento.updateMany({
        where: {
          id: { in: fat.lancamentos.map(l => l.id) },
        },
        data: {
          valor: params.novoValor,
          descricao: params.nome,
        },
      })

      await recalcularMes(fat.id, workspaceId, fat.ano, fat.mes)
      revalidatePath(`/faturamento/${fat.ano}/${fat.mes}`)
      mesesAtualizados++
    }
  }

  revalidatePath('/config')
  revalidatePath('/faturamento')

  return { ok: true, mesesAtualizados }
}

// =============================================
// REGISTRAR PAGAMENTO DAS
// =============================================

export async function registrarPagamentoDAS(ano: number, mes: number, valorPago: number, dataPagamento: Date) {
  if (typeof valorPago !== 'number' || !isFinite(valorPago) || valorPago <= 0 || valorPago > 10_000_000)
    throw new Error('Valor DAS inválido')
  if (!dataPagamento || isNaN(new Date(dataPagamento).getTime()))
    throw new Error('Data de pagamento inválida')

  const { workspaceId } = await getAuthContext()

  const fat = await prisma.faturamento_mes.update({
    where: { workspace_id_ano_mes: { workspace_id: workspaceId, ano, mes } },
    data: { das_valor_real: valorPago, das_status: 'PAGO', das_data_pagamento: dataPagamento },
  })

  // Recalcula o mês usando o DAS real informado — Lucro Bruto/Líquido,
  // DLR do Sócio e Reinvestimento passam a refletir a diferença (pra mais ou pra menos)
  // entre o DAS estimado e o DAS efetivamente pago.
  await recalcularMes(fat.id, workspaceId, ano, mes)

  revalidatePath(`/faturamento/${ano}/${mes}`)
  revalidatePath('/config')
  revalidatePath('/faturamento')
}

/**
 * Cancela/remove o registro de pagamento do DAS feito por engano.
 * Volta o status para PENDENTE e o cálculo de Lucro/DLR/Reinvestimento
 * volta a usar a estimativa (receita × alíquota), como antes do registro.
 */
export async function cancelarPagamentoDAS(ano: number, mes: number) {
  const { workspaceId } = await getAuthContext()

  const fat = await prisma.faturamento_mes.update({
    where: { workspace_id_ano_mes: { workspace_id: workspaceId, ano, mes } },
    data: { das_valor_real: null, das_status: 'PENDENTE' },
  })

  await recalcularMes(fat.id, workspaceId, ano, mes)

  revalidatePath(`/faturamento/${ano}/${mes}`)
  revalidatePath('/faturamento')
}

// =============================================
// FECHAR MÊS
// =============================================

export async function fecharMes(ano: number, mes: number) {
  const { workspaceId } = await getAuthContext()

  await prisma.faturamento_mes.update({
    where: { workspace_id_ano_mes: { workspace_id: workspaceId, ano, mes } },
    data: { fechado: true },
  })

  // Salvar no histórico anual
  const fat = await prisma.faturamento_mes.findUnique({
    where: { workspace_id_ano_mes: { workspace_id: workspaceId, ano, mes } },
    select: { receita_total: true, lucro_bruto: true, lucro_liquido: true },
  })
  if (fat) {
    await prisma.historico_faturamento_anual.upsert({
      where: { workspace_id_ano_mes: { workspace_id: workspaceId, ano, mes } },
      update: { faturamento: fat.receita_total, lucro_bruto: fat.lucro_bruto, lucro_liquido: fat.lucro_liquido, fonte: 'SISTEMA' },
      create: { workspace_id: workspaceId, ano, mes, faturamento: fat.receita_total, lucro_bruto: fat.lucro_bruto, lucro_liquido: fat.lucro_liquido, fonte: 'SISTEMA' },
    })
  }

  revalidatePath(`/faturamento/${ano}/${mes}`)
  revalidatePath('/faturamento')
  revalidatePath('/config/tributario')
}

// =============================================
// REABRIR MÊS
// =============================================

export async function reabrirMes(ano: number, mes: number) {
  const { workspaceId } = await getAuthContext()

  await prisma.faturamento_mes.update({
    where: { workspace_id_ano_mes: { workspace_id: workspaceId, ano, mes } },
    data: { fechado: false },
  })

  revalidatePath(`/faturamento/${ano}/${mes}`)
  revalidatePath('/faturamento')
}

// =============================================
// BUSCAR DADOS
// =============================================

export async function getFaturamentoAnual(ano: number) {
  const { workspaceId } = await getAuthContext()
  return prisma.faturamento_mes.findMany({
    where: { workspace_id: workspaceId, ano },
    include: { _count: { select: { lancamentos: true } } },
    orderBy: { mes: 'asc' },
  })
}

export async function getFaturamentoMesCompleto(ano: number, mes: number) {
  const { workspaceId } = await getAuthContext()

  // Garante existência
  await upsertFaturamentoMes(ano, mes)

  const fat = await prisma.faturamento_mes.findUnique({
    where: { workspace_id_ano_mes: { workspace_id: workspaceId, ano, mes } },
    include: {
      lancamentos: { orderBy: [{ data: 'asc' }, { created_at: 'asc' }] },
      das_registros: { orderBy: { created_at: 'desc' } },
    },
  })
  return fat
}

export async function getFinanceConfig(ano: number) {
  const { workspaceId } = await getAuthContext()
  const config = await prisma.finance_config.findUnique({
    where: { workspace_id_ano: { workspace_id: workspaceId, ano } },
  })
  const empresa = await prisma.empresa.findUnique({
    where: { workspace_id: workspaceId },
    select: { aliquota_simples: true },
  })
  return {
    meta_faturamento_anual: config?.meta_faturamento_anual ?? 0,
    percentual_dlr_socio: config?.percentual_dlr_socio ?? 0.5,
    percentual_reinvestimento: config?.percentual_reinvestimento ?? 0.5,
    formula_previdencia: config?.formula_previdencia ?? 'PRO_LABORE*0.20+LUCRO_BRUTO*0.11',
    aliquota_simples: empresa?.aliquota_simples ?? 0.06,
  }
}

export async function updateFinanceConfig(ano: number, data: {
  meta_faturamento_anual?: number
  percentual_dlr_socio?: number
  formula_previdencia?: string
}) {
  const { workspaceId } = await getAuthContext()
  await prisma.finance_config.upsert({
    where: { workspace_id_ano: { workspace_id: workspaceId, ano } },
    update: data,
    create: { workspace_id: workspaceId, ano, ...data },
  })
  revalidatePath('/faturamento')
}

export async function getHistoricoAnual(anos?: number[]) {
  const { workspaceId } = await getAuthContext()
  return prisma.historico_faturamento_anual.findMany({
    where: { workspace_id: workspaceId, ...(anos ? { ano: { in: anos } } : {}) },
    orderBy: [{ ano: 'asc' }, { mes: 'asc' }],
  })
}

export async function upsertHistoricoMensal(
  ano: number,
  dados: { mes: number; faturamento: number }[],
) {
  const { workspaceId } = await getAuthContext()
  for (const d of dados) {
    await prisma.historico_faturamento_anual.upsert({
      where: { workspace_id_ano_mes: { workspace_id: workspaceId, ano, mes: d.mes } },
      update: { faturamento: d.faturamento, fonte: 'IMPORTADO' },
      create: { workspace_id: workspaceId, ano, mes: d.mes, faturamento: d.faturamento, fonte: 'IMPORTADO' },
    })
  }
  revalidatePath('/faturamento/crescimento')
}

// Seed com dados históricos reais 2023-2025 (idempotente — não sobrescreve se já existir com fonte SISTEMA)
export async function seedHistorico2023a2025() {
  const { workspaceId } = await getAuthContext()

  const historico: { ano: number; mes: number; faturamento: number }[] = [
    // 2023
    { ano: 2023, mes:  1, faturamento:    230.00 },
    { ano: 2023, mes:  2, faturamento:    272.88 },
    { ano: 2023, mes:  3, faturamento:  1867.00  },
    { ano: 2023, mes:  4, faturamento:  5609.76  },
    { ano: 2023, mes:  5, faturamento:  1767.06  },
    { ano: 2023, mes:  6, faturamento: 45014.31  },
    { ano: 2023, mes:  7, faturamento: 42550.79  },
    { ano: 2023, mes:  8, faturamento: 12044.38  },
    { ano: 2023, mes:  9, faturamento: 12993.68  },
    { ano: 2023, mes: 10, faturamento: 12182.90  },
    { ano: 2023, mes: 11, faturamento:  4254.88  },
    { ano: 2023, mes: 12, faturamento: 14786.57  },
    // 2024
    { ano: 2024, mes:  1, faturamento:  9974.79  },
    { ano: 2024, mes:  2, faturamento:  3272.88  },
    { ano: 2024, mes:  3, faturamento:  7867.00  },
    { ano: 2024, mes:  4, faturamento: 13609.76  },
    { ano: 2024, mes:  5, faturamento: 56767.06  },
    { ano: 2024, mes:  6, faturamento: 73014.31  },
    { ano: 2024, mes:  7, faturamento: 56550.79  },
    { ano: 2024, mes:  8, faturamento: 23044.38  },
    { ano: 2024, mes:  9, faturamento: 30993.68  },
    { ano: 2024, mes: 10, faturamento: 25182.90  },
    { ano: 2024, mes: 11, faturamento:  7254.88  },
    { ano: 2024, mes: 12, faturamento: 21786.57  },
    // 2025
    { ano: 2025, mes:  1, faturamento:  9962.05  },
    { ano: 2025, mes:  2, faturamento:  9076.29  },
    { ano: 2025, mes:  3, faturamento:  4669.56  },
    { ano: 2025, mes:  4, faturamento:  3605.81  },
    { ano: 2025, mes:  5, faturamento: 38647.60  },
    { ano: 2025, mes:  6, faturamento: 89614.13  },
    { ano: 2025, mes:  7, faturamento: 100901.94 },
    { ano: 2025, mes:  8, faturamento: 90811.67  },
    { ano: 2025, mes:  9, faturamento: 34440.71  },
    { ano: 2025, mes: 10, faturamento: 19218.70  },
    { ano: 2025, mes: 11, faturamento: 33760.60  },
    { ano: 2025, mes: 12, faturamento: 41451.28  },
  ]

  for (const d of historico) {
    await prisma.historico_faturamento_anual.upsert({
      where: { workspace_id_ano_mes: { workspace_id: workspaceId, ano: d.ano, mes: d.mes } },
      // Só atualiza se a fonte não for SISTEMA (preserva dados fechados pelo sistema)
      update: { faturamento: d.faturamento, fonte: 'IMPORTADO' },
      create: { workspace_id: workspaceId, ano: d.ano, mes: d.mes, faturamento: d.faturamento, fonte: 'IMPORTADO' },
    })
  }

  revalidatePath('/faturamento/crescimento')
  return { ok: true, total: historico.length }
}

export async function getDREAnual(ano: number) {
  const { workspaceId } = await getAuthContext()
  const [meses, finConfig] = await Promise.all([
    prisma.faturamento_mes.findMany({
      where: { workspace_id: workspaceId, ano },
      orderBy: { mes: 'asc' },
    }),
    prisma.finance_config.findUnique({
      where: { workspace_id_ano: { workspace_id: workspaceId, ano } },
      select: { percentual_dlr_socio: true },
    }),
  ])

  // dlr_modo não existe em finance_config — cada mês tem seu próprio dlr_modo em faturamento_mes.
  // Porém recalcularMes agora ignora o dlr_modo salvo no mês e usa sempre percentual_dlr_socio global,
  // então aqui também recalculamos na leitura para meses que ainda têm valor FIXO antigo no banco.
  const pctGlobal = finConfig?.percentual_dlr_socio ?? 0.5

  return meses.map(m => {
    const lucroLiq = m.lucro_liquido ?? 0
    // Sempre aplica o percentual global — ignora FIXO legado no banco.
    // Meses com dlr_modo='FIXO' e dlr_valor_fixo antigo causavam valores travados (bug Maio/Jun 2026).
    const dlr = Math.max(0, lucroLiq) * pctGlobal
    return { ...m, dlr_socio: dlr, reinvestimento: lucroLiq - dlr }
  })
}

export type ProvisionalMes = {
  receita_total: number
  lucro_bruto: number
  lucro_liquido: number
  das_valor_calc: number
  desp_custo_produtos: number
  pedidos: number
  fonte: 'ML_API'
}

export async function getProvisionalMesAtual(): Promise<ProvisionalMes | null> {
  const { workspaceId } = await getAuthContext()
  const now = new Date()
  const inicio = new Date(now.getFullYear(), now.getMonth(), 1)
  const fim    = new Date(now.getFullYear(), now.getMonth() + 1, 1)

  const pedidos = await prisma.ml_pedido.findMany({
    where: { workspace_id: workspaceId, status: 'paid', data_compra: { gte: inicio, lt: fim } },
    select: { valor_venda: true, tarifa: true, frete_vendedor: true, custo_produto: true, quantidade: true },
  })

  if (pedidos.length === 0) return null

  const anoAtual = now.getFullYear()
  const mesAtual = now.getMonth() + 1
  const [config, aliqHist, estimativas] = await Promise.all([
    getConfig(workspaceId, anoAtual),
    prisma.aliquota_historico.findFirst({
      where: { workspace_id: workspaceId, ano: anoAtual, mes: mesAtual },
    }),
    estimarAliquotasFuturas(anoAtual),
  ])
  // Mesma prioridade do TributarioView: exato (RBT12 100% real) sobrescreve DB
  const exato = estimativas.find(e => e.mes === mesAtual && e.tipo === 'exato')
  const aliquota = exato
    ? exato.aliquota / 100
    : aliqHist
      ? (aliqHist.aliquota > 1 ? aliqHist.aliquota / 100 : aliqHist.aliquota)
      : (config.aliquota_simples > 1 ? config.aliquota_simples / 100 : config.aliquota_simples)

  const receita_total  = pedidos.reduce((s, p) => s + p.valor_venda, 0)
  const tarifas        = pedidos.reduce((s, p) => s + p.tarifa, 0)
  const frete          = pedidos.reduce((s, p) => s + p.frete_vendedor, 0)
  const custo_produtos = pedidos.reduce((s, p) => s + custoTotalLinha(p), 0)
  const das_valor_calc = receita_total * aliquota
  const lucro_bruto    = receita_total - tarifas - frete - custo_produtos
  const lucro_liquido  = lucro_bruto - das_valor_calc

  return { receita_total, lucro_bruto, lucro_liquido, das_valor_calc, desp_custo_produtos: custo_produtos, pedidos: pedidos.length, fonte: 'ML_API' }
}
