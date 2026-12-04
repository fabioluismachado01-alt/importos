import { z } from 'zod'

export const idMovimentoLocal = z.string().regex(/^[\w-]{1,64}$/)
export const dadosMovimentoLocal = z.object({
  chave: z.string().uuid(),
  produto_id: idMovimentoLocal,
  origem_id: idMovimentoLocal.nullable(),
  destino_id: idMovimentoLocal,
  quantidade: z.string().regex(/^(0|[1-9]\d{0,6})$/).transform(Number).pipe(z.number().max(1_000_000)),
  referencia: z.string().trim().max(120).refine(v => !/\p{Cc}/u.test(v)).transform(v => v || null),
}).refine(v => v.origem_id === null || (v.origem_id !== v.destino_id && v.quantidade > 0))

export type ResultadoMovimentoLocal = { ok: boolean; mensagem: string }

export function resumoSaldoLocal(
  aberturas: string[], entradas: { id: string; total: number }[], saidas: { id: string; total: number }[],
) {
  const saldos = new Map(aberturas.map(id => [id, 0]))
  for (const { id, total } of entradas) if (saldos.has(id)) saldos.set(id, saldos.get(id)! + total)
  for (const { id, total } of saidas) if (saldos.has(id)) saldos.set(id, saldos.get(id)! - total)
  return saldos
}

const inteiroLocal = (max: number) => z.string().regex(/^(0|[1-9]\d{0,9})$/)
  .transform(Number).pipe(z.number().int().max(max))

export const dadosAjusteLocal = z.object({
  chave: z.string().uuid(),
  produto_id: idMovimentoLocal,
  destino_id: idMovimentoLocal,
  saldo_antes: inteiroLocal(2_147_483_647),
  saldo_contado: inteiroLocal(1_000_000),
  motivo_ajuste: z.string().trim().min(3).max(200).refine(v => !/\p{Cc}/u.test(v)),
  referencia: z.string().trim().max(120).refine(v => !/\p{Cc}/u.test(v)).transform(v => v || null),
})

export const somaEntradasFisicas = (soma: { quantidade: number | null; saldo_contado: number | null; saldo_antes: number | null }) =>
  (soma.quantidade ?? 0) + (soma.saldo_contado ?? 0) - (soma.saldo_antes ?? 0)
