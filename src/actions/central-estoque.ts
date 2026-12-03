'use server'

import { createHash, randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { getAuthContext } from '@/lib/auth'
import { alertaTabelaFinanceira, dateSql, hojeBrasilia, type ResultadoConta } from '@/lib/central/contas'
import { calcularVariacaoEstoque, consumirLotesEmOrdem, lerMovimentoEstoque } from '@/lib/central/estoque'
import { emCaixaSerial, erroCaixa } from '@/lib/central/saldo-caixa-server'

const ROTA = '/estoque/movimentacoes'

export async function registrarMovimentoEstoque(_: ResultadoConta, form: FormData): Promise<ResultadoConta> {
  const { workspaceId, user } = await getAuthContext()
  try {
    const d = lerMovimentoEstoque(form)
    const assinatura = createHash('sha256').update(JSON.stringify([d.produto_id, d.tipo, d.quantidade, d.custoUn?.toString() ?? '', d.observacao])).digest('hex')
    const repetido = await emCaixaSerial(async tx => {
      const existente = await tx.est_movimento.findUnique({
        where: { workspace_id_chave: { workspace_id: workspaceId, chave: d.chave } }, select: { assinatura: true },
      })
      if (existente) {
        if (existente.assinatura !== assinatura) throw new RangeError('Este formulário já foi usado. Atualize a página.')
        return true
      }
      const produto = await tx.produto_catalogo.findFirst({
        where: { id: d.produto_id, workspace_id: workspaceId, ativo: true }, select: { id: true },
      })
      if (!produto) throw new RangeError('Produto não encontrado ou inativo neste espaço.')
      const filtro = { workspace_id: workspaceId, produto_id: produto.id, saldo: { gt: 0 } }
      const anterior = (await tx.est_lote.aggregate({ where: filtro, _sum: { saldo: true } }))._sum.saldo ?? 0
      const { variacao, saldoPosterior } = calcularVariacaoEstoque(d.tipo, d.quantidade, anterior)
      if (variacao > 0 && d.custoUn === null) throw new RangeError('Informe o custo unitário das unidades que entrarão no estoque.')
      const data = dateSql(hojeBrasilia())
      const mov = await tx.est_movimento.create({
        data: {
          workspace_id: workspaceId, produto_id: produto.id, chave: d.chave, assinatura,
          tipo: d.tipo, data, saldo_anterior: anterior, variacao, saldo_posterior: saldoPosterior,
          observacao: d.observacao, registrado_por: user.id,
        },
      })
      if (variacao > 0 && d.custoUn !== null) {
        await tx.est_lote.create({
          data: { workspace_id: workspaceId, produto_id: produto.id, movimento_id: mov.id, data_entrada: data, inicial: variacao, saldo: variacao, custo_un_10000: d.custoUn },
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
            where: { id: baixa.loteId, workspace_id: workspaceId, produto_id: produto.id, saldo: { gte: baixa.quantidade } },
            data: { saldo: { decrement: baixa.quantidade } },
          })
          if (u.count !== 1) throw new RangeError('O saldo mudou durante a baixa. Confira e tente novamente.')
        }
        await tx.est_baixa_lote.createMany({ data: baixas.map(x => ({
          workspace_id: workspaceId, movimento_id: mov.id, lote_id: x.loteId,
          quantidade: x.quantidade, custo_un_10000: x.custoUnitario,
        })) })
      }
      return false
    })
    revalidatePath(ROTA)
    return { ok: true, mensagem: repetido ? 'Movimento já registrado.' : 'Movimento registrado na Central.', proximaChave: randomUUID() }
  } catch (e) {
    if (e instanceof RangeError) return { ok: false, mensagem: e.message }
    if (erroCaixa(e, 'P2002')) return { ok: false, mensagem: 'O movimento pode já ter sido registrado. Confira o histórico.' }
    if (alertaTabelaFinanceira(e)) return { ok: false, mensagem: 'Este ambiente ainda não está habilitado para gravar estoque.' }
    return { ok: false, mensagem: 'Não foi possível gravar o movimento. Confira o histórico.' }
  }
}
