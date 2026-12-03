import { z } from 'zod'
import { dateSql } from './contas'

export function lerCentavosBanco(valor: string, permiteNegativo = false) {
  const s = valor.trim()
  const re = /^-?(?:\d{1,10}|\d{1,3}(?:\.\d{3}){1,3})(?:,\d{1,2})?$/
  if (!re.test(s) || (!permiteNegativo && s.startsWith('-'))) throw new RangeError('Use um valor como 1.234,56.')
  const [inteiro, fracao = ''] = s.replace(/[-.]/g, '').split(',')
  const n = BigInt(inteiro) * BigInt(100) + BigInt(fracao.padEnd(2, '0'))
  return s.startsWith('-') ? -n : n
}

export function validarAbertura(data: string, hoje: string) {
  const d = dateSql(data)
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== data || data > hoje) {
    throw new RangeError('Informe uma data de abertura válida, até hoje.')
  }
  return d
}

const banco = z.enum(['BRADESCO', 'INTER', 'OUTRO'])
export const bancosRotulos = { BRADESCO: 'Bradesco', INTER: 'Inter', OUTRO: 'Outro banco' } as const

export function lerCaixa(form: FormData, hoje: string) {
  const r = z.object({
    nome: z.string().trim().min(1).max(80),
    banco, tipo: z.enum(['CORRENTE', 'INVESTIMENTO']),
    abertura: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    total: z.string().max(24),
  }).safeParse(Object.fromEntries(form))
  if (!r.success) throw new RangeError('Confira o nome, o banco, o tipo, a data e o saldo de abertura.')
  const { total, abertura, ...dados } = r.data
  return { ...dados, aberta_em: validarAbertura(abertura, hoje), inicial_centavos: lerCentavosBanco(total, dados.tipo === 'CORRENTE') }
}

export function lerTransferencia(form: FormData) {
  const r = z.object({
    chave: z.uuid(), origem_id: z.string().min(1).max(64), destino_id: z.string().min(1).max(64),
    valor: z.string().max(24), descricao: z.string().trim().max(120),
  }).safeParse(Object.fromEntries(form))
  if (!r.success) throw new RangeError('Confira as contas e o valor da transferência.')
  const { valor, ...dados } = r.data
  if (dados.origem_id === dados.destino_id) throw new RangeError('Escolha duas contas diferentes.')
  const centavos = lerCentavosBanco(valor)
  if (centavos <= BigInt(0)) throw new RangeError('O valor da transferência deve ser maior que zero.')
  return { ...dados, centavos }
}

export function saldoBanco(inicial: bigint, entradas: bigint | null, saidas: bigint | null) {
  return inicial + (entradas ?? BigInt(0)) - (saidas ?? BigInt(0))
}
