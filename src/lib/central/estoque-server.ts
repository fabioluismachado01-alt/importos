import 'server-only'
import type { Prisma } from '@prisma/client'
import { calcularVariacaoEstoque, consumirLotesEmOrdem, type TipoEstoque } from './estoque'

type EscopoEstoque = { workspaceId: string; produtoId: string; userId: string; data: Date }
type MovimentoEstoque = { chave: string; tipo: TipoEstoque; quantidade: number; custoUn: bigint | null; observacao: string }

export async function gravarMovimentoEstoqueTx(tx: Prisma.TransactionClient, escopo: EscopoEstoque, d: MovimentoEstoque, assinatura: string) {
  // Só os lotes que já existiam na data do movimento (entradas retroativas e vendas pela data da venda).
  const filtro = { workspace_id: escopo.workspaceId, produto_id: escopo.produtoId, saldo: { gt: 0 }, data_entrada: { lte: escopo.data } }
  const anterior = (await tx.est_lote.aggregate({ where: filtro, _sum: { saldo: true } }))._sum.saldo ?? 0
  const { variacao, saldoPosterior } = calcularVariacaoEstoque(d.tipo, d.quantidade, anterior)
  if (variacao > 0 && d.custoUn === null) throw new RangeError('Informe o custo unitário das unidades que entrarão no estoque.')
  const data = escopo.data
  if (d.tipo === 'SALDO_INICIAL') {
    const ja = await tx.est_movimento.findFirst({
      where: { workspace_id: escopo.workspaceId, produto_id: escopo.produtoId, tipo: 'SALDO_INICIAL' }, select: { id: true },
    })
    if (ja) throw new RangeError('Este produto já tem saldo inicial. Para corrigir, estorne o lançamento anterior.')
  }
  const mov = await tx.est_movimento.create({
    data: {
      workspace_id: escopo.workspaceId, produto_id: escopo.produtoId, chave: d.chave, assinatura,
      tipo: d.tipo, data, saldo_anterior: anterior, variacao, saldo_posterior: saldoPosterior,
      observacao: d.observacao, registrado_por: escopo.userId,
    },
  })
  if (variacao > 0 && d.custoUn !== null) {
    await tx.est_lote.create({
      data: { workspace_id: escopo.workspaceId, produto_id: escopo.produtoId, movimento_id: mov.id, data_entrada: data, inicial: variacao, saldo: variacao, custo_un_10000: d.custoUn },
    })
  }
  if (variacao < 0) {
    const lotes = await tx.est_lote.findMany({
      where: filtro, orderBy: [{ data_entrada: 'asc' }, { created_at: 'asc' }, { id: 'asc' }],
      select: { id: true, saldo: true, custo_un_10000: true },
    })
    const baixas = consumirLotesEmOrdem(lotes, -variacao)
    for (const baixa of baixas) {
      const u = await tx.est_lote.updateMany({
        where: { id: baixa.loteId, workspace_id: escopo.workspaceId, produto_id: escopo.produtoId, saldo: { gte: baixa.quantidade } },
        data: { saldo: { decrement: baixa.quantidade } },
      })
      if (u.count !== 1) throw new RangeError('O saldo mudou durante a baixa. Confira e tente novamente.')
    }
    await tx.est_baixa_lote.createMany({ data: baixas.map(x => ({
      workspace_id: escopo.workspaceId, movimento_id: mov.id, lote_id: x.loteId,
      quantidade: x.quantidade, custo_un_10000: x.custoUnitario,
    })) })
  }
}
