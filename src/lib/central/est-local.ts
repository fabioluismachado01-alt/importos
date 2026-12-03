import { z } from 'zod'

export const tiposLocalEstoque = ['PROPRIO', 'FULL', 'OUTRO'] as const
export type TipoLocalEstoque = typeof tiposLocalEstoque[number]

export const rotulosLocalEstoque: Readonly<Record<TipoLocalEstoque, string>> = {
  PROPRIO: 'Estoque próprio',
  FULL: 'Full',
  OUTRO: 'Outro local',
}

export const dadosCriarLocalEstoque = z.object({
  codigo: z.string().trim().toUpperCase().regex(/^[A-Z0-9]+(?:[-_][A-Z0-9]+)*$/).max(32),
  nome: z.string().trim().min(2).max(120).regex(/^[^\p{Cc}]+$/u),
  tipo: z.enum(tiposLocalEstoque),
})

export const dadosEstadoLocalEstoque = z.object({
  localId: z.string().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/),
  ativo: z.enum(['true', 'false']).transform(v => v === 'true'),
})

export type ResultadoLocalEstoque = { ok: boolean; mensagem: string }

export function tabelaLocalEstoqueAusente(e: unknown) {
  return typeof e === 'object' && e !== null && 'code' in e && e.code === 'P2021'
}
