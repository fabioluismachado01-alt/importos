import { z } from 'zod'

const tipos = ['ENTRADA', 'SAIDA', 'INVENTARIO', 'SALDO_INICIAL'] as const
export type TipoEstoque = typeof tipos[number]

export function lerMovimentoEstoque(form: FormData) {
  const v = z.object({
    chave: z.uuid(), produto_id: z.string().min(1).max(64), tipo: z.enum(tipos),
    quantidade: z.string().regex(/^\d{1,7}$/).transform(Number).refine(n => n <= 1_000_000),
    custo: z.string().trim().max(25).optional(), observacao: z.string().trim().min(1).max(160),
  }).safeParse(Object.fromEntries(form))
  if (!v.success) throw new RangeError('Confira produto, quantidade e descrição.')
  const { custo, ...dados } = v.data
  if (dados.quantidade === 0 && dados.tipo !== 'INVENTARIO') throw new RangeError('A quantidade precisa ser maior que zero.')
  let custoUn: bigint | null = null
  if (custo) {
    if (!/^(?:\d{1,9}|\d{1,3}(?:\.\d{3}){1,2})(?:,\d{1,4})?$/.test(custo)) {
      throw new RangeError('Informe o custo unitário em reais, com até quatro casas decimais.')
    }
    const [real, fracao = ''] = custo.replaceAll('.', '').split(',')
    custoUn = BigInt(real) * BigInt(10000) + BigInt(fracao.padEnd(4, '0'))
    if (custoUn <= BigInt(0)) throw new RangeError('O custo unitário precisa ser maior que zero.')
  }
  return { ...dados, custoUn }
}

export function calcularVariacaoEstoque(tipo: TipoEstoque, quantidade: number, saldo: number) {
  // SALDO_INICIAL é uma entrada com data informada (abertura do estoque / migração do Tiny).
  const variacao = tipo === 'INVENTARIO' ? quantidade - saldo : tipo === 'ENTRADA' || tipo === 'SALDO_INICIAL' ? quantidade : -quantidade
  if (!Number.isSafeInteger(saldo) || saldo < 0 || !Number.isSafeInteger(quantidade) || quantidade < 0 || saldo + variacao > 1_000_000_000) {
    throw new RangeError('Saldo ou quantidade inválida.')
  }
  if (saldo + variacao < 0) throw new RangeError('Estoque insuficiente. Nenhuma unidade foi baixada.')
  return { variacao, saldoPosterior: saldo + variacao }
}

// O banco já entrega lotes do mais antigo ao mais recente, inclusive nos empates.
export function consumirLotesEmOrdem(lotes: { id: string; saldo: number; custo_un_10000: bigint }[], quantidade: number) {
  if (!Number.isSafeInteger(quantidade) || quantidade < 0) throw new RangeError('Quantidade de saída inválida.')
  let restante = quantidade
  const baixas = []
  for (const l of lotes) {
    const n = Math.min(restante, l.saldo)
    if (n > 0) baixas.push({ loteId: l.id, quantidade: n, custoUnitario: l.custo_un_10000 })
    restante -= n
    if (!restante) break
  }
  if (restante) throw new RangeError('Estoque insuficiente. Nenhuma unidade foi baixada.')
  return baixas
}

export function custoEstoqueFmt(v: bigint) {
  return 'R$ ' + (v / BigInt(10000)).toLocaleString('pt-BR') + ',' + (v % BigInt(10000)).toString().padStart(4, '0')
}
