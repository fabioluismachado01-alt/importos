import 'server-only'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { saldoBanco } from './caixa'

export const erroCaixa = (erro: unknown, code: string) =>
  typeof erro === 'object' && erro !== null && 'code' in erro && erro.code === code

export async function emCaixaSerial<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let tentativa = 0; ; tentativa++) {
    try { return await prisma.$transaction(fn, { isolationLevel: 'Serializable' }) }
    catch (e) {
      if (tentativa >= 2 || !erroCaixa(e, 'P2034')) throw e
    }
  }
}

export async function calcularSaldoCaixa(
  tx: Prisma.TransactionClient,
  conta: { id: string; workspace_id: string; inicial_centavos: bigint },
) {
  const base = { workspace_id: conta.workspace_id }
  const [entradas, saidas, movimentos] = await Promise.all([
    tx.fin_transferencia.aggregate({ where: { ...base, destino_id: conta.id }, _sum: { centavos: true } }),
    tx.fin_transferencia.aggregate({ where: { ...base, origem_id: conta.id }, _sum: { centavos: true } }),
    tx.fin_movimento_caixa.aggregate({ where: { ...base, conta_id: conta.id }, _sum: { centavos: true } }),
  ])
  return saldoBanco(conta.inicial_centavos, entradas._sum.centavos, saidas._sum.centavos) + (movimentos._sum.centavos ?? BigInt(0))
}
