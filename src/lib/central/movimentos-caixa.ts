import { z } from 'zod'
import { lerCentavosBanco } from './caixa'

export function movimentoDeBaixa(tipo: string, centavos: bigint) {
  if (centavos <= BigInt(0)) throw new RangeError('A parcela precisa ter valor positivo.')
  if (tipo === 'PAGAR') return { tipo: 'PAGAMENTO', centavos: -centavos } as const
  if (tipo === 'RECEBER') return { tipo: 'RECEBIMENTO', centavos } as const
  throw new RangeError('Tipo de conta inválido.')
}

export function lerRendimento(form: FormData) {
  const r = z.object({
    chave: z.uuid(), conta_id: z.string().min(1).max(64),
    descricao: z.string().trim().max(120), valor: z.string().max(24),
  }).safeParse(Object.fromEntries(form))
  if (!r.success) throw new RangeError('Confira a conta e o valor do rendimento.')
  const { valor, ...dados } = r.data
  const centavos = lerCentavosBanco(valor)
  if (centavos <= BigInt(0)) throw new RangeError('O rendimento precisa ser maior que zero.')
  return { ...dados, centavos, descricao: dados.descricao || 'Rendimento de investimento' }
}

export const rotulosMovimentos: Record<string, string> = {
  RENDIMENTO: 'Rendimento', RECEBIMENTO: 'Recebimento', PAGAMENTO: 'Pagamento', ESTORNO: 'Estorno',
}
