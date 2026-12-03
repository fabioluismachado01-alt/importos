import 'server-only'
import { prisma } from '@/lib/prisma'
import { dateSql, hojeBrasilia } from './contas'
import { dataProjetada, DIAS_CAIXA, projetarCaixa } from './caixa-projecao'

export async function carregarProjecaoCaixa(workspace_id: string, hoje = hojeBrasilia()) {
  const agora = dateSql(hoje)
  const fim = dateSql(dataProjetada(hoje, DIAS_CAIXA - 1))
  const corrente = { workspace_id, tipo: 'CORRENTE', aberta_em: { lte: agora } }
  const abertas = { workspace_id, liquidada_em: null }
  const zero = BigInt(0)
  return prisma.$transaction(async tx => {
    const [abertura, entrada, saida, movimentos, pagar, receber, atrasadoPagar, atrasadoReceber] = await Promise.all([
      tx.fin_caixa.aggregate({ where: corrente, _count: { id: true }, _sum: { inicial_centavos: true } }),
      tx.fin_transferencia.aggregate({ where: { workspace_id, data: { lte: agora }, destino: corrente }, _sum: { centavos: true } }),
      tx.fin_transferencia.aggregate({ where: { workspace_id, data: { lte: agora }, origem: corrente }, _sum: { centavos: true } }),
      tx.fin_movimento_caixa.aggregate({ where: { workspace_id, data: { lte: agora }, conta: corrente }, _sum: { centavos: true } }),
      tx.fin_parcela.groupBy({ by: ['vencimento'], where: { ...abertas, vencimento: { gte: agora, lte: fim }, conta: { tipo: 'PAGAR', workspace_id } }, _sum: { valor_centavos: true } }),
      tx.fin_parcela.groupBy({ by: ['vencimento'], where: { ...abertas, vencimento: { gte: agora, lte: fim }, conta: { tipo: 'RECEBER', workspace_id } }, _sum: { valor_centavos: true } }),
      tx.fin_parcela.aggregate({ where: { ...abertas, vencimento: { lt: agora }, conta: { tipo: 'PAGAR', workspace_id } }, _sum: { valor_centavos: true } }),
      tx.fin_parcela.aggregate({ where: { ...abertas, vencimento: { lt: agora }, conta: { tipo: 'RECEBER', workspace_id } }, _sum: { valor_centavos: true } }),
    ])
    const saldo = abertura._count.id === 0 ? null : (abertura._sum.inicial_centavos ?? zero)
      + (entrada._sum.centavos ?? zero) - (saida._sum.centavos ?? zero) + (movimentos._sum.centavos ?? zero)
    return projetarCaixa(hoje, saldo, [
      ...pagar.map(p => ({ dia: p.vencimento.toISOString().slice(0, 10), pagar: p._sum.valor_centavos ?? zero, receber: zero })),
      ...receber.map(p => ({ dia: p.vencimento.toISOString().slice(0, 10), receber: p._sum.valor_centavos ?? zero, pagar: zero })),
      { dia: dataProjetada(hoje, -1), pagar: atrasadoPagar._sum.valor_centavos ?? zero, receber: atrasadoReceber._sum.valor_centavos ?? zero },
    ])
  }, { isolationLevel: 'RepeatableRead' })
}
