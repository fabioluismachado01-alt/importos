import { z } from 'zod'

export const dadosContaContabil = z.object({
  codigo: z.string().trim().max(32).regex(/^[A-Za-z0-9][A-Za-z0-9._/-]*$/),
  nome: z.string().trim().min(2).max(120).refine((nome) => !/[\u0000-\u001F\u007F]/.test(nome)),
})
const identificador = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/)
export const dadosClassificacao = z.object({
  movimentoId: identificador,
  debitoId: identificador,
  creditoId: identificador,
}).refine((dados) => dados.debitoId !== dados.creditoId)

export type ContaContabil = { codigo: string; nome: string }
type Classificacao = { debito: ContaContabil; credito: ContaContabil }
export const selecaoPlano = { select: { debito: { select: { codigo: true, nome: true } }, credito: { select: { codigo: true, nome: true } } } } as const

/** O estorno usa as contas do movimento original, em sentido inverso. */
export function contasContabeis(direta: Classificacao | null, original: Classificacao | null, estorno: boolean) {
  return estorno ? original && { debito: original.credito, credito: original.debito } : direta
}
