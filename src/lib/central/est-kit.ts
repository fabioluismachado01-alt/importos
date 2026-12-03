import { z } from 'zod'

const id = z.string().regex(/^[\w-]{1,64}$/)
export const dadosKit = z.object({
  kitId: id,
  componenteId: id,
}).refine(v => v.kitId !== v.componenteId)

export const quantidadeKit = z.string().regex(/^[1-9]\d{0,6}$/)
  .transform(Number).pipe(z.number().int().min(1).max(1_000_000))

export type ResultadoKit = { ok: boolean; mensagem: string }
