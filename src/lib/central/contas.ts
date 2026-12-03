import { z } from 'zod'
import { parcelarConta } from './operacao'

export const contasTipos = ['PAGAR', 'RECEBER'] as const

export type ResultadoConta = { ok: boolean; mensagem: string; proximaChave?: string; aviso?: string }

function opcional(form: FormData, nome: string) {
  return form.get(nome) || undefined
}

const entrada = z.object({
  chave: z.uuid(),
  tipo: z.enum(contasTipos),
  descricao: z.string().trim().min(1).max(120),
  contraparte: z.string().trim().max(120).optional(),
  categoria: z.string().trim().max(80).optional(),
  emissao: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  valor: z.string().trim().regex(/^(?:\d{1,10}|\d{1,3}(?:\.\d{3}){1,3})(?:,\d{1,2})?$/),
  prazos: z.string().trim().regex(/^\d{1,4}(?:\s*\/\s*\d{1,4}){0,59}$/),
})

export function lerConta(form: FormData) {
  const d = entrada.safeParse({
    chave: form.get('chave'), tipo: form.get('tipo'), descricao: form.get('descricao'),
    contraparte: opcional(form, 'contraparte'), categoria: opcional(form, 'categoria'), emissao: form.get('emissao'),
    valor: form.get('valor'), prazos: form.get('prazos'),
  })
  if (!d.success) throw new RangeError('Confira tipo, descrição, data, valor e prazos. Use 1.234,56 e prazos como 30/60/90.')
  const { valor, prazos, ...conta } = d.data
  const [reais, centavos = ''] = valor.replaceAll('.', '').split(',')
  const total = Number(reais) * 100 + Number(centavos.padEnd(2, '0'))
  const parcelas = parcelarConta(total, conta.emissao, prazos.split('/').map(Number))
  if (parcelas.some(p => p.valorCentavos < 1)) throw new RangeError('Cada parcela precisa ter ao menos R$ 0,01.')
  return { ...conta, parcelas }
}

export function hojeBrasilia() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', dateStyle: 'short' }).format(new Date())
}

/**
 * Data informada pelo usuário (baixa, transferência, rendimento, estoque): AAAA-MM-DD,
 * vazia = hoje em America/Sao_Paulo; nunca futura; opcionalmente não anterior a `minimo`.
 */
export function lerDataInformada(valor: FormDataEntryValue | null | undefined, hoje: string, minimo?: { dia: string; motivo: string }) {
  if (valor !== null && valor !== undefined && typeof valor !== 'string') throw new RangeError('Data inválida.')
  const dia = (valor ?? '').trim() || hoje
  const d = /^\d{4}-\d{2}-\d{2}$/.test(dia) ? dateSql(dia) : new Date(NaN)
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== dia) throw new RangeError('Informe uma data válida (dd/mm/aaaa).')
  if (dia > hoje) throw new RangeError('A data não pode ser futura.')
  if (minimo && dia < minimo.dia) throw new RangeError(minimo.motivo)
  return dia
}

export function diaIso(d: Date) {
  return d.toISOString().slice(0, 10)
}

export function dateSql(dia: string) {
  return new Date(dia + 'T00:00:00.000Z')
}

export function fmtCentavos(centavos: bigint) {
  const magnitude = centavos < BigInt(0) ? -centavos : centavos
  const reais = (magnitude / BigInt(100)).toLocaleString('pt-BR')
  const fração = (magnitude % BigInt(100)).toString().padStart(2, '0')
  return (centavos < BigInt(0) ? '−' : '') + 'R$ ' + reais + ',' + fração
}

export function alertaTabelaFinanceira(error: unknown) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2021'
}
