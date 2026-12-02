// Funções de servidor do Mercado Livre que NÃO são server actions (S-03).
// Ficam fora de arquivos 'use server' para não virarem endpoints chamáveis por POST:
// getTokenValido devolve o token OAuth em claro e runAutoSyncInterno sincroniza
// todos os workspaces sem checar sessão. Só importar de código de servidor.
import 'server-only' // erro de build se algum componente cliente importar este arquivo
import { prisma } from '@/lib/prisma'
import { refreshMLToken, getMLOrders } from '@/lib/ml-api'
import type { MLOrder } from '@/lib/ml-api'
import { encryptToken, decryptToken } from '@/lib/crypto'
import { sanitizeSaleFee, alocarFretePorEnvio, classificarDevolucao, statusNormalizado } from '@/lib/ml-calculos'
import type { DevolucaoStatus } from '@/lib/ml-calculos'
import { buscarAdsDiariosML, buscarAdsPorItemML } from '@/lib/ml-ads'


// ─── Token válido (renova se necessário) ──────────────────────────────────────

export async function getTokenValido(conexaoId: string, workspaceId: string): Promise<string> {
  const conn = await prisma.ml_conexao.findFirst({
    where: { id: conexaoId, workspace_id: workspaceId },
  })
  if (!conn) throw new Error('Conexão não encontrada')

  // Token ainda válido (margem de 5 min)
  if (conn.expires_at > new Date(Date.now() + 5 * 60 * 1000)) {
    return decryptToken(conn.access_token)
  }

  // Renova
  const tokens = await refreshMLToken(decryptToken(conn.refresh_token))
  await prisma.ml_conexao.update({
    where: { id: conexaoId },
    data: {
      access_token: encryptToken(tokens.access_token),
      refresh_token: encryptToken(tokens.refresh_token),
      expires_at: new Date(Date.now() + tokens.expires_in * 1000),
    },
  })
  return tokens.access_token
}

// ─── Sincronizar pedidos ──────────────────────────────────────────────────────

// Custo de frete do vendedor por envio: list_cost − cost (parte paga pelo comprador).
async function buscarCustosEnvio(token: string, shipmentIds: string[]): Promise<Map<string, number>> {
  const custos = new Map<string, number>()
  const unicos = Array.from(new Set(shipmentIds))
  for (let i = 0; i < unicos.length; i += 10) {
    const lote = unicos.slice(i, i + 10)
    await Promise.all(lote.map(async (shipId) => {
      try {
        const res = await fetch(`https://api.mercadolibre.com/shipments/${shipId}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!res.ok) return
        const ship = await res.json()
        const listCost: number = ship.shipping_option?.list_cost ?? 0
        const buyerCost: number = ship.shipping_option?.cost ?? 0
        custos.set(String(shipId), Math.max(0, listCost - buyerCost))
      } catch { /* envio sem custo conhecido: fica fora do mapa */ }
    }))
  }
  return custos
}

// Repasse do ML (Mercado Pago): money_release_status (released | pending…) e money_release_date.
// Só pagamentos ainda não liberados são consultados; uma vez "released" o pedido não é mais relido.
async function _atualizarLiquidacao(
  token: string,
  conn: { id: string; workspace_id: string },
  dateFrom: Date,
): Promise<void> {
  const pendentes = await prisma.ml_pedido.findMany({
    where: {
      workspace_id: conn.workspace_id,
      conexao_id: conn.id,
      status: 'paid',
      payment_id: { not: null },
      data_compra: { gte: dateFrom },
      OR: [{ liquidacao_status: null }, { liquidacao_status: { not: 'released' } }],
    },
    select: { payment_id: true },
    distinct: ['payment_id'],
    take: 400,
  })
  const diag: Record<string, number> = {}
  for (let i = 0; i < pendentes.length; i += 10) {
    await Promise.all(pendentes.slice(i, i + 10).map(async ({ payment_id }) => {
      try {
        const res = await fetch(`https://api.mercadopago.com/v1/payments/${payment_id}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        diag[`http_${res.status}`] = (diag[`http_${res.status}`] ?? 0) + 1
        if (!res.ok) return
        const pg = await res.json()
        const status: string | null = pg?.money_release_status ?? null
        const data = pg?.money_release_date ? new Date(pg.money_release_date) : null
        diag[status ?? 'sem_status'] = (diag[status ?? 'sem_status'] ?? 0) + 1
        await prisma.ml_pedido.updateMany({
          where: { workspace_id: conn.workspace_id, payment_id: payment_id! },
          data: { liquidacao_status: status, liquidacao_data: data },
        })
      } catch { diag.erro = (diag.erro ?? 0) + 1 }
    }))
  }
  console.log(`[liquidacao-ml] consultados=${pendentes.length}`, JSON.stringify(diag))
}

// Pós-venda: para cada reclamação, consulta a devolução e classifica.
// Só roda para pedidos com order.mediations (poucos), então o custo em chamadas é baixo.
async function buscarStatusDevolucoes(token: string, claimIds: string[]): Promise<Map<string, DevolucaoStatus>> {
  const resultado = new Map<string, DevolucaoStatus>()
  const unicos = Array.from(new Set(claimIds))
  for (let i = 0; i < unicos.length; i += 10) {
    const lote = unicos.slice(i, i + 10)
    await Promise.all(lote.map(async (claimId) => {
      try {
        const res = await fetch(`https://api.mercadolibre.com/post-purchase/v2/claims/${claimId}/returns`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (res.status === 404) { resultado.set(claimId, classificarDevolucao(null)); return }
        if (!res.ok) return // falha transitória: mantém o status já gravado
        const ret = await res.json()
        resultado.set(claimId, classificarDevolucao({ status: ret?.status, status_money: ret?.status_money }))
      } catch { /* mantém o status já gravado */ }
    }))
  }
  return resultado
}

// Busca TODOS os pedidos pagos da janela (até 1000), consulta o custo de cada envio uma vez
// e grava com o frete rateado sobre o conjunto inteiro (pacotes podem cruzar páginas da API).
// Product Ads do ML: grava o total diário da conexão (até 90 dias). Falha aqui não derruba o sync de pedidos.
export async function _sincronizarAdsML(
  token: string,
  conn: { id: string; workspace_id: string },
  dateFrom: Date,
): Promise<number> {
  try {
    const limite = new Date(Date.now() - 89 * 86_400_000)
    const desde = dateFrom < limite ? limite : dateFrom
    const dias = await buscarAdsDiariosML(token, desde, new Date())
    if (!dias) return 0
    for (const d of dias) {
      const data = new Date(`${d.data}T00:00:00.000Z`)
      const valores = {
        custo: d.custo, receita: d.receita, receita_direta: d.receita_direta,
        unidades: d.unidades, cliques: d.cliques, impressoes: d.impressoes,
      }
      await prisma.ml_ads_dia.upsert({
        where: { conexao_id_data: { conexao_id: conn.id, data } },
        create: { workspace_id: conn.workspace_id, conexao_id: conn.id, data, ...valores },
        update: valores,
      })
    }
    console.log(`[ads-ml] ${dias.length} dias gravados, custo R$ ${dias.reduce((s, d) => s + d.custo, 0).toFixed(2)}`)

    // Por anúncio (até 31 dias): substitui a janela inteira para não deixar linha velha
    const itens = await buscarAdsPorItemML(token, desde, new Date())
    if (itens) {
      const ini = new Date(Math.max(desde.getTime(), Date.now() - 30 * 86_400_000))
      const iniDia = new Date(`${ini.toISOString().slice(0, 10)}T00:00:00.000Z`)
      await prisma.ml_ads_item_dia.deleteMany({ where: { conexao_id: conn.id, data: { gte: iniDia } } })
      if (itens.length) {
        await prisma.ml_ads_item_dia.createMany({
          data: itens.map(i => ({
            workspace_id: conn.workspace_id, conexao_id: conn.id,
            data: new Date(`${i.data}T00:00:00.000Z`), ml_item_id: i.ml_item_id,
            custo: i.custo, receita: i.receita, unidades: i.unidades,
          })),
          skipDuplicates: true,
        })
      }
      console.log(`[ads-ml] ${itens.length} linhas por anúncio, custo R$ ${itens.reduce((s, i) => s + i.custo, 0).toFixed(2)}`)
    }
    return dias.length
  } catch (err) {
    console.error('[ads-ml] falhou:', err)
    return 0
  }
}

export async function _gravarPedidosPagos(
  token: string,
  conn: { id: string; workspace_id: string; ml_user_id: string },
  dateFrom: Date,
  skuMap: Map<string, { id: string; sku_interno: string | null; custo_brl: number | null }>,
): Promise<{ sincronizados: number; erros: number }> {
  const pedidos: MLOrder[] = []
  let offset = 0
  let totalAPI = 1
  while (offset < Math.min(totalAPI, 1000)) { // cap em 1000 pedidos por sync
    const data = await getMLOrders(token, conn.ml_user_id, offset, 50, dateFrom)
    totalAPI = data.paging.total
    pedidos.push(...data.results)
    if (data.results.length === 0) break
    offset += 50
  }

  const shipmentIds = pedidos
    .map(o => o.shipping?.id)
    .filter((id): id is number => id != null)
    .map(id => String(id))
  const custoPorEnvio = await buscarCustosEnvio(token, shipmentIds)
  const fretePorLinha = alocarFretePorEnvio(pedidos, custoPorEnvio)

  const claimDoPedido = (o: MLOrder) => {
    const m = o.mediations?.[0]
    return m?.id != null ? String(m.id) : null
  }
  const statusDevolucao = await buscarStatusDevolucoes(
    token,
    pedidos.map(claimDoPedido).filter((c): c is string => c != null),
  )

  let sincronizados = 0
  let erros = 0
  for (const order of pedidos) {
    for (const orderItem of order.order_items) {
      try {
        const sku = orderItem.item.seller_sku?.toUpperCase() ?? null
        const produto = sku ? skuMap.get(sku) : undefined
        const foto = (orderItem.item.thumbnail ?? orderItem.item.picture_url ?? '')
          .replace('http://', 'https://')

        // Tipo de logística (fulfillment = Full, drop_off = agência, etc.)
        const logisticaTipo =
          order.shipping?.logistic_type ??
          order.shipping?.mode ??
          orderItem.item.logistic_type ??
          null

        const frete = fretePorLinha.get(`${order.id}:${orderItem.item.id}`) ?? null
        const tarifa = sanitizeSaleFee(orderItem.sale_fee, orderItem.unit_price, orderItem.quantity)
        const claimId = claimDoPedido(order)
        const devolucao = claimId ? statusDevolucao.get(claimId) : undefined
        const tags = order.tags?.length ? order.tags.join(',') : null
        const pagamento = order.payments?.find(pg => pg.status === 'approved') ?? order.payments?.[0]
        const paymentId = pagamento?.id != null ? String(pagamento.id) : null

        await prisma.ml_pedido.upsert({
          where: {
            workspace_id_ml_order_id_ml_item_id: {
              workspace_id: conn.workspace_id,
              ml_order_id: String(order.id),
              ml_item_id: orderItem.item.id,
            },
          },
          create: {
            conexao_id: conn.id,
            workspace_id: conn.workspace_id,
            ml_order_id: String(order.id),
            ml_item_id: orderItem.item.id,
            status: order.status ?? 'paid',
            data_compra: new Date(order.date_created),
            comprador_nick: order.buyer?.nickname ?? 'Desconhecido',
            titulo: orderItem.item.title ?? '',
            foto_url: foto || null,
            sku: orderItem.item.seller_sku ?? null,
            quantidade: orderItem.quantity ?? 1,
            valor_venda: (orderItem.unit_price ?? 0) * (orderItem.quantity ?? 1),
            tarifa,
            frete_vendedor: frete ?? 0,
            custo_produto: produto?.custo_brl ?? null,
            produto_id: produto?.id ?? null,
            logistica_tipo: logisticaTipo,
            devolucao_status: devolucao ?? null,
            claim_id: claimId,
            ml_tags: tags,
            payment_id: paymentId,
          },
          update: {
            status: order.status ?? 'paid',
            quantidade: orderItem.quantity ?? 1,
            valor_venda: (orderItem.unit_price ?? 0) * (orderItem.quantity ?? 1),
            tarifa,
            // custo do envio não consultado nesta rodada: mantém o frete já gravado
            ...(frete != null && { frete_vendedor: frete }),
            logistica_tipo: logisticaTipo,
            ml_tags: tags,
            claim_id: claimId,
            ...(paymentId && { payment_id: paymentId }),
            // sem reclamação → limpa; com reclamação e consulta ok → atualiza; consulta falhou → mantém
            ...(claimId == null ? { devolucao_status: null } : devolucao ? { devolucao_status: devolucao } : {}),
            ...(foto && { foto_url: foto }),
            // custo_produto NÃO é atualizado aqui: ele é o custo da época da venda
            // (gravado na criação ou ajustado por "Atualizar custo com vigência" / rateio).
            // Sobrescrever com o custo atual do catálogo apagava esse histórico.
            ...(produto && { produto_id: produto.id }),
          },
        })
        sincronizados++
      } catch {
        erros++
      }
    }
  }

  // Reconciliação: pedido gravado como pago, dentro da janela, que sumiu da busca de pagos.
  // Acontece quando o ML muda o status para algo fora de "paid"/"cancelled" (ex.: invalid,
  // partially_refunded) — sem isso o pedido ficava preso como venda para sempre.
  // O status bruto do ML fica registrado em ml_tags como "ml_status:<status>".
  const vistos = Array.from(new Set(pedidos.map(o => String(o.id))))
  const orfaos = await prisma.ml_pedido.findMany({
    where: {
      workspace_id: conn.workspace_id,
      conexao_id: conn.id,
      status: 'paid',
      data_compra: { gte: dateFrom },
      ml_order_id: { notIn: vistos },
    },
    select: { ml_order_id: true },
    distinct: ['ml_order_id'],
  })
  const diag: Record<string, number> = {}
  for (let i = 0; i < orfaos.length; i += 10) {
    await Promise.all(orfaos.slice(i, i + 10).map(async ({ ml_order_id }) => {
      try {
        const res = await fetch(`https://api.mercadolibre.com/orders/${ml_order_id}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        diag[`http_${res.status}`] = (diag[`http_${res.status}`] ?? 0) + 1
        if (!res.ok) return
        const o: MLOrder = await res.json()
        const statusML = o.status ?? 'desconhecido'
        diag[statusML] = (diag[statusML] ?? 0) + 1
        await prisma.ml_pedido.updateMany({
          where: { workspace_id: conn.workspace_id, ml_order_id },
          data: {
            status: statusNormalizado(statusML),
            ml_tags: [...(o.tags ?? []), `ml_status:${statusML}`].join(','),
          },
        })
        sincronizados++
      } catch { erros++ }
    }))
  }
  console.log(`[sync-ml] janela desde ${dateFrom.toISOString()}: busca=${pedidos.length} orfaos=${orfaos.length}`, JSON.stringify(diag))

  // Repasse: consulta no Mercado Pago os pagamentos ainda não liberados da janela
  await _atualizarLiquidacao(token, conn, dateFrom)

  // Pedidos que ainda não têm custo (SKU cadastrado depois da venda) recebem o custo atual do catálogo
  const produtosComCusto = Array.from(skuMap.values()).filter(p => p.custo_brl != null)
  for (const p of produtosComCusto) {
    await prisma.ml_pedido.updateMany({
      where: { workspace_id: conn.workspace_id, produto_id: p.id, custo_produto: null },
      data: { custo_produto: p.custo_brl },
    })
  }
  return { sincronizados, erros }
}
// Chamada interna pelo instrumentation (sem auth de sessão)
export async function runAutoSyncInterno(): Promise<void> {
  const agora = new Date()
  const conexoes = await prisma.ml_conexao.findMany({
    where: { auto_sync_ativo: true, ativo: true },
  })

  for (const conn of conexoes) {
    const intervaloMs = conn.auto_sync_intervalo_horas * 60 * 60 * 1000
    const deveSincronizar =
      !conn.last_synced_at ||
      agora.getTime() - new Date(conn.last_synced_at).getTime() >= intervaloMs

    if (!deveSincronizar) continue

    try {
      const token = await getTokenValido(conn.id, conn.workspace_id)

      // Sync pedidos dos últimos 30 dias
      const dateFrom = new Date(agora.getTime() - 30 * 86_400_000)
      const { sincronizados } = await _syncPedidosInterno(token, conn, dateFrom)

      await prisma.ml_conexao.update({
        where: { id: conn.id },
        data: { last_synced_at: agora },
      })

      console.log(`[auto-sync] ${conn.nickname}: ${sincronizados} pedidos sincronizados`)
    } catch (err) {
      console.error(`[auto-sync] Erro em ${conn.nickname}:`, err)
    }
  }
}

// Lógica de sync extraída para ser reutilizável sem getAuthContext
async function _syncPedidosInterno(
  token: string,
  conn: { id: string; workspace_id: string; ml_user_id: string },
  dateFrom: Date,
): Promise<{ sincronizados: number }> {
  const produtos = await prisma.produto_catalogo.findMany({
    where: { workspace_id: conn.workspace_id, sku_interno: { not: null } },
    select: { id: true, sku_interno: true, custo_brl: true },
  })
  const skuMap = new Map(produtos.map(p => [p.sku_interno!.toUpperCase(), p]))

  const { sincronizados } = await _gravarPedidosPagos(token, conn, dateFrom, skuMap)
  await _sincronizarAdsML(token, conn, dateFrom)

  // Cancelados com date_last_updated
  const cancelParams = new URLSearchParams({
    seller: conn.ml_user_id, 'order.status': 'cancelled', sort: 'date_desc',
    offset: '0', limit: '50', 'order.date_last_updated.from': dateFrom.toISOString(),
  })
  const cancelRes = await fetch(`https://api.mercadolibre.com/orders/search?${cancelParams}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (cancelRes.ok) {
    const cancelData = await cancelRes.json()
    for (const order of cancelData.results) {
      for (const oi of order.order_items) {
        try {
          await prisma.ml_pedido.updateMany({
            where: { workspace_id: conn.workspace_id, ml_order_id: String(order.id) },
            data: { status: 'cancelled' },
          })
        } catch { /* ignora */ }
      }
    }
  }

  return { sincronizados }
}
