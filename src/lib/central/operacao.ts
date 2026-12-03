// Núcleo puro da Central. Não altera os cálculos ou registros legados.
const DAY_MS = 86_400_000

function inteiroNaoNegativo(n: number, campo: string) {
  if (!Number.isSafeInteger(n) || n < 0) throw new RangeError(campo)
  return n
}

function diaUtc(data: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw new RangeError('Data inválida')
  const t = Date.parse(data + 'T00:00:00.000Z')
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== data) {
    throw new RangeError('Data inválida')
  }
  return t
}

function somarDias(data: string, dias: number) {
  return new Date(diaUtc(data) + dias * DAY_MS).toISOString().slice(0, 10)
}

export function parcelarConta(totalCentavos: number, emissao: string, prazosEmDias: readonly number[]) {
  inteiroNaoNegativo(totalCentavos, 'Total inválido')
  diaUtc(emissao)
  if (!prazosEmDias.length || prazosEmDias.length > 360) throw new RangeError('Prazos inválidos')
  const prazos = prazosEmDias.map(d => inteiroNaoNegativo(d, 'Prazo inválido'))
  if (prazos.some((dia, i) => dia > 3650 || (i > 0 && dia <= prazos[i - 1]))) {
    throw new RangeError('Informe os prazos em ordem crescente')
  }
  const base = Math.floor(totalCentavos / prazos.length)
  const resto = totalCentavos % prazos.length
  return prazos.map((dias, i) => ({
    numero: i + 1, vencimento: somarDias(emissao, dias), valorCentavos: base + (i < resto ? 1 : 0),
  }))
}

export function preverRepasse(brutoCentavos: number, descontosCentavos: readonly number[]) {
  inteiroNaoNegativo(brutoCentavos, 'Valor bruto inválido')
  const descontos = descontosCentavos.reduce((s, n) => {
    return inteiroNaoNegativo(s + inteiroNaoNegativo(n, 'Desconto inválido'), 'Total de descontos inválido')
  }, 0)
  return { brutoCentavos, descontosCentavos: descontos, liquidoCentavos: brutoCentavos - descontos }
}

export type LoteEstoque = { id: string; entrada: string; disponivel: number }

export function alocarSaidaPeps(lotes: readonly LoteEstoque[], quantidade: number) {
  inteiroNaoNegativo(quantidade, 'Quantidade inválida')
  const vistos = new Set<string>()
  const ordem = lotes.map(lote => {
    if (!lote.id || vistos.has(lote.id)) throw new RangeError('Identificador de lote inválido ou repetido')
    vistos.add(lote.id)
    diaUtc(lote.entrada)
    inteiroNaoNegativo(lote.disponivel, 'Saldo inválido')
    return lote
  }).sort((a, b) => (a.entrada < b.entrada ? -1 : a.entrada > b.entrada ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  let restante = quantidade
  const baixas = []
  for (const lote of ordem) {
    const quantidadeBaixa = Math.min(restante, lote.disponivel)
    if (quantidadeBaixa > 0) baixas.push({ loteId: lote.id, quantidade: quantidadeBaixa })
    restante -= quantidadeBaixa
    if (!restante) break
  }
  return restante ? { ok: false as const, falta: restante } : { ok: true as const, baixas }
}

export function prazoBolsista(inicio: string) {
  // O dia de entrada conta: 17/11 a 31/12 perfazem 45 dias.
  const encerramento = somarDias(inicio, 44)
  return { encerramento, aviso: somarDias(encerramento, -7) }
}
