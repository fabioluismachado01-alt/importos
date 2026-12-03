import { z } from 'zod'
import { dateSql } from './contas'
import { movimentoDeBaixa } from './movimentos-caixa'

const entrada = z.object({
  conta_id: z.string().min(1).max(64),
  parcela_id: z.string().min(1).max(64),
  fitid: z.string().trim().min(1).max(255),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  centavos: z.string().regex(/^-?[1-9]\d{0,11}$/),
})

export function lerVinculoOfx(form: FormData, hoje: string) {
  const r = entrada.safeParse(Object.fromEntries(form))
  if (!r.success) throw new RangeError('Confira a conta e a linha do extrato. O identificador e o valor precisam ser válidos.')
  const data = dateSql(r.data.data)
  if (!Number.isFinite(data.getTime()) || data.toISOString().slice(0, 10) !== r.data.data || r.data.data > hoje) {
    throw new RangeError('Informe uma data de extrato válida, até hoje.')
  }
  return { ...r.data, data, centavos: BigInt(r.data.centavos) }
}

export function conferirParcelaOfx(
  linha: { data: Date; centavos: bigint },
  parcela: { vencimento: Date; valor_centavos: bigint; tipo: string },
) {
  const m = movimentoDeBaixa(parcela.tipo, parcela.valor_centavos)
  if (linha.centavos !== m.centavos) throw new RangeError('Valor ou direção do extrato não corresponde à parcela.')
  if (linha.data.getTime() !== parcela.vencimento.getTime()) throw new RangeError('A data do extrato não corresponde ao vencimento.')
  return m
}
