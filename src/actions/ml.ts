'use server'

import { revalidatePath } from 'next/cache'
import { getAuthContext, getSession } from '@/lib/auth'
import { criarStateML, novoNonce } from '@/lib/ml-oauth-state'
import { resolverSessionSecret } from '@/lib/session-secret'
import { prisma } from '@/lib/prisma'
import { getMLAuthUrl, getMLOrders } from '@/lib/ml-api'
import { estimarAliquotasFuturas } from '@/actions/aliquotas'
import { sanitizeSaleFee, custoTotalLinha } from '@/lib/ml-calculos'
import { getTokenValido, _gravarPedidosPagos, _sincronizarAdsML } from '@/lib/ml-server'

// ─── URL de conexão OAuth ─────────────────────────────────────────────────────

export async function getMLConnectUrl(): Promise<string> {
  const { workspaceId } = await getAuthContext()
  // S-08: state assinado (HMAC) + nonce guardado na sessão de quem iniciou a conexão
  const nonce = novoNonce()
  const session = await getSession()
  session.mlOauthNonce = nonce
  await session.save()
  const state = criarStateML({ workspaceId, nonce, emitidoEm: Date.now() }, resolverSessionSecret())
  return getMLAuthUrl(state)
}

// ─── Listar conexões ativas ───────────────────────────────────────────────────

export async function getMLConexoes() {
  const { workspaceId } = await getAuthContext()
  return prisma.ml_conexao.findMany({
    where: { workspace_id: workspaceId, ativo: true },
    select: {
      id: true,
      nickname: true,
      ml_user_id: true,
      expires_at: true,
      created_at: true,
      auto_sync_ativo: true,
      auto_sync_intervalo_horas: true,
      last_synced_at: true,
      _count: { select: { pedidos: true } },
    },
    orderBy: { created_at: 'asc' },
  })
}

// ─── Desconectar conta ────────────────────────────────────────────────────────

export async function desconectarML(conexaoId: string) {
  const { workspaceId } = await getAuthContext()
  await prisma.ml_conexao.deleteMany({
    where: { id: conexaoId, workspace_id: workspaceId },
  })
  revalidatePath('/marketplaces')
}

export async function sincronizarMLPedidos(
  conexaoId: string,
  opcoes?: { dias?: number },
): Promise<{ sincronizados: number; erros: number }> {
  const { workspaceId } = await getAuthContext()

  const conn = await prisma.ml_conexao.findFirst({
    where: { id: conexaoId, workspace_id: workspaceId },
  })
  if (!conn) throw new Error('Conexão não encontrada')

  const token = await getTokenValido(conexaoId, workspaceId)

  // Mapeia SKUs do catálogo para vincular custo automaticamente
  const produtos = await prisma.produto_catalogo.findMany({
    where: { workspace_id: workspaceId, sku_interno: { not: null } },
    select: { id: true, sku_interno: true, custo_brl: true },
  })
  const skuMap = new Map(produtos.map(p => [p.sku_interno!.toUpperCase(), p]))

  const dateFrom = opcoes?.dias
    ? new Date(Date.now() - opcoes.dias * 86_400_000)
    : new Date(Date.now() - 30 * 86_400_000) // padrão: últimos 30 dias

  let { sincronizados, erros } = await _gravarPedidosPagos(token, conn, dateFrom, skuMap)
  await _sincronizarAdsML(token, conn, dateFrom)

  // Sincroniza pedidos cancelados/devolvidos usando date_last_updated para capturar
  // devoluções recentes de pedidos mais antigos que a janela de sync
  let cancelOffset = 0
  let cancelTotal = 1
  while (cancelOffset < Math.min(cancelTotal, 500)) {
    try {
      const data = await getMLOrders(token, conn.ml_user_id, cancelOffset, 50, dateFrom, 'cancelled', true)
      cancelTotal = data.paging.total
      for (const order of data.results) {
        for (const orderItem of order.order_items) {
          try {
            const sku = orderItem.item.seller_sku?.toUpperCase() ?? null
            const produto = sku ? skuMap.get(sku) : undefined
            const foto = (orderItem.item.thumbnail ?? orderItem.item.picture_url ?? '')
              .replace('http://', 'https://')
            await prisma.ml_pedido.upsert({
              where: { workspace_id_ml_order_id_ml_item_id: { workspace_id: workspaceId, ml_order_id: String(order.id), ml_item_id: orderItem.item.id } },
              create: {
                workspace_id: workspaceId,
                conexao_id: conexaoId,
                ml_order_id: String(order.id),
                ml_item_id: orderItem.item.id,
                status: 'cancelled',
                data_compra: new Date(order.date_created),
                comprador_nick: order.buyer?.nickname ?? 'Desconhecido',
                titulo: orderItem.item.title ?? '',
                foto_url: foto || null,
                sku: orderItem.item.seller_sku ?? null,
                quantidade: orderItem.quantity,
                valor_venda: orderItem.unit_price * orderItem.quantity,
                tarifa: sanitizeSaleFee(orderItem.sale_fee, orderItem.unit_price, orderItem.quantity),
                frete_vendedor: 0,
                custo_produto: produto?.custo_brl ?? null,
                logistica_tipo: null,
              },
              update: { status: 'cancelled', tarifa: sanitizeSaleFee(orderItem.sale_fee, orderItem.unit_price, orderItem.quantity) },
            })
            sincronizados++
          } catch { erros++ }
        }
      }
      cancelOffset += 50
    } catch { break }
  }

  // A API de pedidos do ML não retorna thumbnail em order_items[].item.
  // Fazemos um fetch em lote dos itens sem foto ao final de cada sync.
  const semFoto = await prisma.ml_pedido.findMany({
    where: { workspace_id: workspaceId, conexao_id: conexaoId, foto_url: null },
    select: { ml_item_id: true },
    distinct: ['ml_item_id'],
  })
  if (semFoto.length > 0) {
    const ids = semFoto.map(p => p.ml_item_id)
    const thumbMap = new Map<string, string>()
    for (let i = 0; i < ids.length; i += 20) {
      const batch = ids.slice(i, i + 20).join(',')
      try {
        const res = await fetch(
          `https://api.mercadolibre.com/items?ids=${batch}&attributes=id,thumbnail`,
          { headers: { Authorization: `Bearer ${token}` } },
        )
        if (res.ok) {
          const data: Array<{ code: number; body: { id: string; thumbnail: string } }> = await res.json()
          for (const d of data) {
            if (d.code === 200 && d.body?.thumbnail)
              thumbMap.set(d.body.id, d.body.thumbnail.replace('http://', 'https://'))
          }
        }
      } catch { /* ignora */ }
    }
    for (const [mlItemId, fotoUrl] of thumbMap) {
      await prisma.ml_pedido.updateMany({
        where: { workspace_id: workspaceId, ml_item_id: mlItemId, foto_url: null },
        data: { foto_url: fotoUrl },
      })
    }
  }

  revalidatePath('/marketplaces/pedidos')
  return { sincronizados, erros }
}

// ─── Buscar pedidos para exibição ─────────────────────────────────────────────

export type MLPedidoRow = {
  id: string
  ml_order_id: string
  ml_item_id: string
  conexao_id: string
  nickname: string
  status: string
  data_compra: Date
  comprador_nick: string
  titulo: string
  foto_url: string | null
  sku: string | null
  quantidade: number
  valor_venda: number
  tarifa: number
  frete_vendedor: number
  imposto: number
  custo_produto: number | null
  lucro: number
  margem: number
  devolucao_status: string | null
  logistica_tipo: string | null
  liquidacao_status: string | null
  liquidacao_data: Date | null
}

export async function getMLPedidos(filtros?: {
  conexaoId?: string
  dias?: number
  busca?: string
}): Promise<MLPedidoRow[]> {
  const { workspaceId } = await getAuthContext()

  const dias = filtros?.dias ?? 30
  const desde = new Date(Date.now() - dias * 86_400_000)

  const pedidos = await prisma.ml_pedido.findMany({
    where: {
      workspace_id: workspaceId,
      data_compra: { gte: desde },
      ...(filtros?.conexaoId ? { conexao_id: filtros.conexaoId } : {}),
      ...(filtros?.busca
        ? {
            OR: [
              { titulo: { contains: filtros.busca } },
              { comprador_nick: { contains: filtros.busca } },
              { sku: { contains: filtros.busca } },
            ],
          }
        : {}),
    },
    include: { conexao: { select: { nickname: true } } },
    orderBy: { data_compra: 'desc' },
  })

  return pedidos.map(p => {
    // imposto é calculado no componente com aliquota histórica; aqui retornamos 0 como placeholder
    const imposto = 0
    const lucro = p.valor_venda - p.tarifa - p.frete_vendedor - imposto - custoTotalLinha(p)
    const margem = p.valor_venda > 0 ? (lucro / p.valor_venda) * 100 : 0
    return {
      id: p.id,
      ml_order_id: p.ml_order_id,
      ml_item_id: p.ml_item_id,
      conexao_id: p.conexao_id,
      nickname: p.conexao.nickname,
      status: p.status,
      data_compra: p.data_compra,
      comprador_nick: p.comprador_nick,
      titulo: p.titulo,
      foto_url: p.foto_url,
      sku: p.sku,
      quantidade: p.quantidade,
      valor_venda: p.valor_venda,
      tarifa: p.tarifa,
      frete_vendedor: p.frete_vendedor,
      imposto,
      custo_produto: p.custo_produto,
      lucro,
      margem,
      devolucao_status: p.devolucao_status,
      logistica_tipo: p.logistica_tipo,
      liquidacao_status: p.liquidacao_status,
      liquidacao_data: p.liquidacao_data,
    }
  })
}

// ─── Editar custo de um pedido individualmente ────────────────────────────────

export async function editarCustoPedido(pedidoId: string, custo: number) {
  const { workspaceId } = await getAuthContext()
  await prisma.ml_pedido.updateMany({
    where: { id: pedidoId, workspace_id: workspaceId },
    data: { custo_produto: custo },
  })
  revalidatePath('/marketplaces/pedidos')
}

// ─── Resumo para o dashboard ──────────────────────────────────────────────────

export async function getMLResumo(dias = 30) {
  const { workspaceId } = await getAuthContext()
  const desde = new Date(Date.now() - dias * 86_400_000)

  const pedidos = await prisma.ml_pedido.findMany({
    where: { workspace_id: workspaceId, status: { not: 'cancelled' }, data_compra: { gte: desde } },
    select: { valor_venda: true, tarifa: true, frete_vendedor: true, custo_produto: true, quantidade: true },
  })

  const faturamento = pedidos.reduce((s, p) => s + p.valor_venda, 0)
  const tarifas = pedidos.reduce((s, p) => s + p.tarifa, 0)
  const frete = pedidos.reduce((s, p) => s + p.frete_vendedor, 0)
  const custos = pedidos.reduce((s, p) => s + custoTotalLinha(p), 0)
  const lucro = faturamento - tarifas - frete - custos
  const unidades = pedidos.reduce((s, p) => s + p.quantidade, 0)

  return {
    pedidos: pedidos.length,
    unidades,
    faturamento,
    tarifas,
    frete,
    custos,
    lucro,
    margem: faturamento > 0 ? (lucro / faturamento) * 100 : 0,
    ticket_medio: pedidos.length > 0 ? faturamento / pedidos.length : 0,
  }
}

// ─── Sincronizar Estoque (via pedidos — sem chamar API de itens) ──────────────

export async function sincronizarMLEstoque(
  conexaoId: string,
): Promise<{ sincronizados: number }> {
  const { workspaceId } = await getAuthContext()

  const conn = await prisma.ml_conexao.findFirst({
    where: { id: conexaoId, workspace_id: workspaceId },
  })
  if (!conn) throw new Error('Conexão não encontrada')

  // Pega o último pedido de cada item (para ter título/foto/sku/logística atualizados)
  const pedidos = await prisma.ml_pedido.findMany({
    where: { conexao_id: conexaoId, workspace_id: workspaceId },
    orderBy: { data_compra: 'desc' },
    select: { ml_item_id: true, titulo: true, foto_url: true, sku: true, logistica_tipo: true },
  })

  // Deduplica mantendo o pedido mais recente de cada item
  const mapaItens = new Map<string, typeof pedidos[0]>()
  for (const p of pedidos) {
    if (!mapaItens.has(p.ml_item_id)) mapaItens.set(p.ml_item_id, p)
  }

  // Busca thumbnails via API ML (com auth) em lotes de 20
  const token = await getTokenValido(conexaoId, workspaceId)
  const thumbnailMap = new Map<string, string>()
  const allIds = Array.from(mapaItens.keys())
  for (let i = 0; i < allIds.length; i += 20) {
    const batch = allIds.slice(i, i + 20).join(',')
    try {
      const res = await fetch(
        `https://api.mercadolibre.com/items?ids=${batch}&attributes=id,thumbnail`,
        { headers: { Authorization: `Bearer ${token}` } },
      )
      if (res.ok) {
        const data: Array<{ code: number; body: { id: string; thumbnail: string } }> = await res.json()
        for (const d of data) {
          if (d.code === 200 && d.body?.thumbnail) {
            thumbnailMap.set(d.body.id, d.body.thumbnail.replace('http://', 'https://'))
          }
        }
      }
    } catch { /* ignora erro de foto */ }
  }

  let sincronizados = 0
  for (const item of mapaItens.values()) {
    const fotoUrl = thumbnailMap.get(item.ml_item_id) ?? item.foto_url ?? null

    await prisma.ml_estoque.upsert({
      where: {
        workspace_id_ml_item_id: {
          workspace_id: workspaceId,
          ml_item_id: item.ml_item_id,
        },
      },
      create: {
        conexao_id: conexaoId,
        workspace_id: workspaceId,
        ml_item_id: item.ml_item_id,
        titulo: item.titulo,
        foto_url: fotoUrl,
        sku: item.sku,
        quantidade: -1,
        status: 'active',
        logistica_tipo: item.logistica_tipo,
        synced_at: new Date(),
      },
      update: {
        titulo: item.titulo,
        foto_url: fotoUrl,
        sku: item.sku,
        logistica_tipo: item.logistica_tipo,
        synced_at: new Date(),
      },
    })
    sincronizados++
  }

  revalidatePath('/marketplaces/estoque')
  // Backfill de fotos: API de pedidos não retorna thumbnail, buscar em lote
  const semFoto = await prisma.ml_pedido.findMany({
    where: { workspace_id: conn.workspace_id, conexao_id: conn.id, foto_url: null },
    select: { ml_item_id: true },
    distinct: ['ml_item_id'],
  })
  if (semFoto.length > 0) {
    const ids = semFoto.map(p => p.ml_item_id)
    const thumbMap = new Map<string, string>()
    for (let i = 0; i < ids.length; i += 20) {
      const batch = ids.slice(i, i + 20).join(',')
      try {
        const res = await fetch(
          `https://api.mercadolibre.com/items?ids=${batch}&attributes=id,thumbnail`,
          { headers: { Authorization: `Bearer ${token}` } },
        )
        if (res.ok) {
          const data: Array<{ code: number; body: { id: string; thumbnail: string } }> = await res.json()
          for (const d of data)
            if (d.code === 200 && d.body?.thumbnail)
              thumbMap.set(d.body.id, d.body.thumbnail.replace('http://', 'https://'))
        }
      } catch { /* ignora */ }
    }
    for (const [mlItemId, fotoUrl] of thumbMap) {
      await prisma.ml_pedido.updateMany({
        where: { workspace_id: conn.workspace_id, ml_item_id: mlItemId, foto_url: null },
        data: { foto_url: fotoUrl },
      })
    }
  }

  return { sincronizados }
}

// ─── Backfill de imagens nos pedidos ─────────────────────────────────────────

export async function backfillFotosPedidos(): Promise<{ atualizados: number }> {
  const { workspaceId } = await getAuthContext()

  const conn = await prisma.ml_conexao.findFirst({
    where: { workspace_id: workspaceId, ativo: true },
  })
  if (!conn) throw new Error('Nenhuma conexão ML ativa')

  const token = await getTokenValido(conn.id, workspaceId)

  // Pega todos os ml_item_id únicos sem foto
  const semFoto = await prisma.ml_pedido.findMany({
    where: { workspace_id: workspaceId, foto_url: null },
    select: { ml_item_id: true },
    distinct: ['ml_item_id'],
  })

  if (semFoto.length === 0) return { atualizados: 0 }

  const thumbnailMap = new Map<string, string>()
  const ids = semFoto.map(p => p.ml_item_id)

  for (let i = 0; i < ids.length; i += 20) {
    const batch = ids.slice(i, i + 20).join(',')
    try {
      const res = await fetch(
        `https://api.mercadolibre.com/items?ids=${batch}&attributes=id,thumbnail`,
        { headers: { Authorization: `Bearer ${token}` } },
      )
      if (res.ok) {
        const data: Array<{ code: number; body: { id: string; thumbnail: string } }> = await res.json()
        for (const d of data) {
          if (d.code === 200 && d.body?.thumbnail) {
            thumbnailMap.set(d.body.id, d.body.thumbnail.replace('http://', 'https://'))
          }
        }
      }
    } catch { /* continua */ }
  }

  let atualizados = 0
  for (const [mlItemId, fotoUrl] of thumbnailMap) {
    await prisma.ml_pedido.updateMany({
      where: { workspace_id: workspaceId, ml_item_id: mlItemId, foto_url: null },
      data: { foto_url: fotoUrl },
    })
    atualizados++
  }

  revalidatePath('/marketplaces')
  return { atualizados }
}

// ─── Buscar Estoque para exibição ─────────────────────────────────────────────

export type MLEstoqueItem = {
  id: string
  ml_item_id: string
  conexao_id: string
  nickname: string
  titulo: string
  foto_url: string | null
  sku: string | null
  quantidade: number
  status: string
  logistica_tipo: string | null
  synced_at: Date
}

export async function getMLEstoque(conexaoId?: string): Promise<MLEstoqueItem[]> {
  const { workspaceId } = await getAuthContext()

  const estoques = await prisma.ml_estoque.findMany({
    where: {
      workspace_id: workspaceId,
      ...(conexaoId ? { conexao_id: conexaoId } : {}),
    },
    include: { conexao: { select: { nickname: true } } },
    orderBy: { quantidade: 'desc' },
  })

  return estoques.map(e => ({
    id: e.id,
    ml_item_id: e.ml_item_id,
    conexao_id: e.conexao_id,
    nickname: e.conexao.nickname,
    titulo: e.titulo,
    foto_url: e.foto_url,
    sku: e.sku,
    quantidade: e.quantidade,
    status: e.status,
    logistica_tipo: e.logistica_tipo,
    synced_at: e.synced_at,
  }))
}

// ─── Logística por modalidade ─────────────────────────────────────────────────

const LOGISTICA_LABEL: Record<string, string> = {
  fulfillment:  'Full (ML)',
  drop_off:     'Agência',
  xd_drop_off:  'Coleta ML',
  self_service: 'Envio próprio',
  not_specified: 'Não especificado',
}

export type LogisticaRow = {
  tipo: string
  label: string
  pedidos: number
  faturamento: number
  percentual: number
}

export async function getMLLogisticaResumo(filtros?: {
  dias?: number
  conexaoId?: string
}): Promise<LogisticaRow[]> {
  const { workspaceId } = await getAuthContext()
  const dias = filtros?.dias ?? 30
  const desde = new Date(Date.now() - dias * 86_400_000)

  const pedidos = await prisma.ml_pedido.findMany({
    where: {
      workspace_id: workspaceId,
      status: { not: 'cancelled' },
      data_compra: { gte: desde },
      ...(filtros?.conexaoId ? { conexao_id: filtros.conexaoId } : {}),
    },
    select: { logistica_tipo: true, valor_venda: true },
  })

  const totalFat = pedidos.reduce((s, p) => s + p.valor_venda, 0)

  const agrupado = new Map<string, { pedidos: number; faturamento: number }>()
  for (const p of pedidos) {
    const tipo = p.logistica_tipo ?? 'not_specified'
    const curr = agrupado.get(tipo) ?? { pedidos: 0, faturamento: 0 }
    agrupado.set(tipo, { pedidos: curr.pedidos + 1, faturamento: curr.faturamento + p.valor_venda })
  }

  return Array.from(agrupado.entries())
    .map(([tipo, vals]) => ({
      tipo,
      label: LOGISTICA_LABEL[tipo] ?? tipo,
      pedidos: vals.pedidos,
      faturamento: vals.faturamento,
      percentual: totalFat > 0 ? (vals.faturamento / totalFat) * 100 : 0,
    }))
    .sort((a, b) => b.faturamento - a.faturamento)
}

// ─── Curva ABC ────────────────────────────────────────────────────────────────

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

export async function getMLCurvaABC(filtros?: {
  dias?: number
  conexaoId?: string
}): Promise<CurvaABCItem[]> {
  const { workspaceId } = await getAuthContext()
  const dias = filtros?.dias ?? 30
  const desde = new Date(Date.now() - dias * 86_400_000)

  const [pedidos, cancelados] = await Promise.all([
    prisma.ml_pedido.findMany({
      where: {
        workspace_id: workspaceId,
        status: { not: 'cancelled' },
        data_compra: { gte: desde },
        ...(filtros?.conexaoId ? { conexao_id: filtros.conexaoId } : {}),
      },
      select: {
        titulo: true, foto_url: true, sku: true, ml_item_id: true,
        quantidade: true, valor_venda: true, tarifa: true,
        frete_vendedor: true, custo_produto: true,
      },
    }),
    prisma.ml_pedido.findMany({
      where: {
        workspace_id: workspaceId,
        status: 'cancelled',
        data_compra: { gte: desde },
        ...(filtros?.conexaoId ? { conexao_id: filtros.conexaoId } : {}),
      },
      select: { sku: true, ml_item_id: true },
    }),
  ])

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

// ─── Alíquota vigente (historico do mês atual → fallback empresa) ─────────────

export async function getAliquotaSimples(): Promise<number> {
  const { workspaceId } = await getAuthContext()
  const agora = new Date()
  const anoAtual = agora.getFullYear()
  const mesAtual = agora.getMonth() + 1

  const [historico, empresa, estimativas] = await Promise.all([
    prisma.aliquota_historico.findFirst({
      where: { workspace_id: workspaceId, ano: anoAtual, mes: mesAtual },
      select: { aliquota: true },
    }),
    prisma.empresa.findFirst({
      where: { workspace_id: workspaceId },
      select: { aliquota_simples: true },
    }),
    estimarAliquotasFuturas(anoAtual),
  ])

  // Exato sobrescreve DB — mesma prioridade do TributarioView
  const exato = estimativas.find(e => e.mes === mesAtual && e.tipo === 'exato')
  if (exato) return exato.aliquota
  if (historico) return historico.aliquota
  return empresa?.aliquota_simples ?? 6.0
}

// ─── Histórico de alíquotas por mês (para cálculo correto por período) ────────

export type AliquotaMes = { ano: number; mes: number; aliquota: number }

export async function getAliquotasHistorico(): Promise<{ historico: AliquotaMes[]; padrao: number }> {
  const { workspaceId } = await getAuthContext()
  const ano = new Date().getFullYear()

  const [historicoDb, empresa, estimativas] = await Promise.all([
    prisma.aliquota_historico.findMany({
      where: { workspace_id: workspaceId },
      select: { ano: true, mes: true, aliquota: true },
      orderBy: [{ ano: 'asc' }, { mes: 'asc' }],
    }),
    prisma.empresa.findFirst({
      where: { workspace_id: workspaceId },
      select: { aliquota_simples: true },
    }),
    estimarAliquotasFuturas(ano),
  ])

  // Mesma prioridade do TributarioView:
  // - exato (RBT12 100% real) sobrescreve qualquer valor salvo no DB
  // - estimativa preenche meses sem valor salvo
  const historico: AliquotaMes[] = historicoDb.map(h => ({ ...h }))
  for (const est of estimativas) {
    const idx = historico.findIndex(h => h.ano === ano && h.mes === est.mes)
    if (est.tipo === 'exato') {
      if (idx >= 0) historico[idx].aliquota = est.aliquota
      else historico.push({ ano, mes: est.mes, aliquota: est.aliquota })
    } else if (idx < 0) {
      historico.push({ ano, mes: est.mes, aliquota: est.aliquota })
    }
  }

  return { historico, padrao: empresa?.aliquota_simples ?? 0.06 }
}

// ─── Ads mensais (lançados manualmente na planilha) ──────────────────────────

export type AdsMes = {
  ano: number
  mes: number
  desp_ads_ml: number
}

// ─── Custo de logística própria (por tipo de envio) ──────────────────────────

export async function getCustosLogistica(): Promise<Record<string, number>> {
  const { workspaceId } = await getAuthContext()
  const rows = await prisma.ml_logistica_custo.findMany({ where: { workspace_id: workspaceId } })
  return Object.fromEntries(rows.map(r => [r.logistica_tipo, r.custo_por_pedido]))
}

export async function salvarCustoLogistica(logisticaTipo: string, custoPorPedido: number) {
  const { workspaceId } = await getAuthContext()
  if (!Number.isFinite(custoPorPedido) || custoPorPedido < 0) throw new Error('Custo inválido')
  await prisma.ml_logistica_custo.upsert({
    where: { workspace_id_logistica_tipo: { workspace_id: workspaceId, logistica_tipo: logisticaTipo } },
    create: { workspace_id: workspaceId, logistica_tipo: logisticaTipo, custo_por_pedido: custoPorPedido },
    update: { custo_por_pedido: custoPorPedido },
  })
  revalidatePath('/marketplaces/pedidos')
}

export type AdsDiaRow = { data: string; conexao_id: string; custo: number; receita: number }

// Ads do ML vindos da API (Product Ads). Quando existir para o período, substitui o lançamento manual mensal.
export async function getAdsDiarios(dias = 400): Promise<AdsDiaRow[]> {
  const { workspaceId } = await getAuthContext()
  const desde = new Date(Date.now() - dias * 86_400_000)
  const rows = await prisma.ml_ads_dia.findMany({
    where: { workspace_id: workspaceId, data: { gte: desde } },
    select: { data: true, conexao_id: true, custo: true, receita: true },
    orderBy: { data: 'asc' },
  })
  return rows.map(r => ({ ...r, data: r.data.toISOString().slice(0, 10) }))
}

export type AdsItemRow = { data: string; conexao_id: string; ml_item_id: string; custo: number }

// Ads por anúncio (últimos dias) — usado para o lucro por produto após ads
export async function getAdsPorItem(dias = 40): Promise<AdsItemRow[]> {
  const { workspaceId } = await getAuthContext()
  const desde = new Date(Date.now() - dias * 86_400_000)
  const rows = await prisma.ml_ads_item_dia.findMany({
    where: { workspace_id: workspaceId, data: { gte: desde } },
    select: { data: true, conexao_id: true, ml_item_id: true, custo: true },
  })
  return rows.map(r => ({ ...r, data: r.data.toISOString().slice(0, 10) }))
}

export async function getAdsMensais(): Promise<AdsMes[]> {
  const { workspaceId } = await getAuthContext()
  const meses = await prisma.faturamento_mes.findMany({
    where: { workspace_id: workspaceId },
    select: { ano: true, mes: true, desp_ads_ml: true },
    orderBy: [{ ano: 'desc' }, { mes: 'desc' }],
    take: 14,
  })
  return meses
}

// ─── Auto-Sync ────────────────────────────────────────────────────────────────

export async function configurarAutoSync(
  conexaoId: string,
  ativo: boolean,
  intervalHoras: number,
): Promise<void> {
  const { workspaceId } = await getAuthContext()
  await prisma.ml_conexao.updateMany({
    where: { id: conexaoId, workspace_id: workspaceId },
    data: { auto_sync_ativo: ativo, auto_sync_intervalo_horas: intervalHoras },
  })
  revalidatePath('/marketplaces')
}
