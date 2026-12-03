// Importação de extratos OFX em texto. Não concilia nem grava lançamentos.
export type LinhaOfx = { fitId: string; data: string; centavos: number; descricao: string }

function tag(texto: string, nome: string) {
  return texto.match(new RegExp('<' + nome + '>\\s*([^<\\r\\n]+)', 'i'))?.[1]?.trim() ?? ''
}

function decodificar(valor: string) {
  const entidades: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
  return valor.replace(/&(amp|lt|gt|quot|apos);/gi, (_, entidade: string) => entidades[entidade.toLowerCase()])
}

/**
 * Aceita o padrão OFX (1234.56) e o que bancos brasileiros exportam: vírgula decimal (1234,56)
 * e separador de milhar (1.234,56 / 1,234.56). Com os dois separadores, o último é o decimal.
 * Com um só: 1 ou 2 dígitos depois dele = decimal; grupos de 3 = milhar.
 */
export function moedaEmCentavos(bruto: string) {
  const valor = bruto.replace(/\s/g, '')
  const m = /^([+-]?)([\d.,]+)$/.exec(valor)
  if (!m || !/\d/.test(m[2])) throw new RangeError('Valor OFX inválido')
  const corpo = m[2]
  const ultimo = Math.max(corpo.lastIndexOf('.'), corpo.lastIndexOf(','))
  let inteiro = corpo, fracao = ''
  if (ultimo >= 0) {
    const sep = corpo[ultimo], outro = sep === '.' ? ',' : '.'
    const depois = corpo.slice(ultimo + 1)
    const ehDecimal = corpo.includes(outro) || (/^\d{1,2}$/.test(depois) && corpo.indexOf(sep) === ultimo)
    if (ehDecimal) {
      if (!/^\d{1,2}$/.test(depois)) throw new RangeError('Valor OFX inválido')
      inteiro = corpo.slice(0, ultimo)
      fracao = depois
      if (inteiro.includes(sep)) throw new RangeError('Valor OFX inválido')
      if (inteiro.includes(outro) && !new RegExp('^\\d{1,3}(?:\\' + outro + '\\d{3})+$').test(inteiro)) throw new RangeError('Valor OFX inválido')
      inteiro = inteiro.split(outro).join('')
    } else {
      if (!new RegExp('^\\d{1,3}(?:\\' + sep + '\\d{3})+$').test(corpo)) throw new RangeError('Valor OFX inválido')
      inteiro = corpo.split(sep).join('')
    }
  }
  if (!/^\d+$/.test(inteiro || '0')) throw new RangeError('Valor OFX inválido')
  const magnitude = Number(inteiro || '0') * 100 + Number(fracao.padEnd(2, '0'))
  if (!Number.isSafeInteger(magnitude)) throw new RangeError('Valor OFX fora do intervalo')
  return magnitude === 0 ? 0 : m[1] === '-' ? -magnitude : magnitude
}

function dia(data: string) {
  const m = /^(\d{4})(\d{2})(\d{2})(?:\d{6}(?:\.\d+)?(?:\[[^\]]+\])?)?$/.exec(data)
  if (!m) throw new RangeError('Data OFX inválida')
  const iso = m.slice(1).join('-')
  const t = Date.parse(iso + 'T00:00:00Z')
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== iso) {
    throw new RangeError('Data OFX inválida')
  }
  return iso
}

export type ExtratoOfx = { linhas: LinhaOfx[]; avisos: string[]; bankId: string; acctId: string }

/** Lê o extrato com avisos (FITID repetido) e a identificação da conta (BANKID/ACCTID). */
export function lerExtratoOfxCompleto(texto: string): ExtratoOfx {
  if (texto.length > 10_000_000) throw new RangeError('Extrato OFX grande demais')
  const extratos = [...texto.matchAll(/<STMTRS>([\s\S]*?)<\/STMTRS>/gi)]
  if (extratos.length !== 1) throw new RangeError('Informe um extrato OFX bancário de uma única conta')
  const extrato = extratos[0][1]
  if (tag(extrato, 'CURDEF').toUpperCase() !== 'BRL') throw new RangeError('Extrato precisa estar em BRL')
  const lista = extrato.match(/<BANKTRANLIST>([\s\S]*?)<\/BANKTRANLIST>/i)?.[1]
  if (lista === undefined) throw new RangeError('Lista de transações não encontrada no extrato')
  const blocos = [...lista.matchAll(/<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi)]
  if ((lista.match(/<STMTTRN>/gi)?.length ?? 0) !== blocos.length) throw new RangeError('Transação OFX incompleta')
  const vistos = new Map<string, LinhaOfx>()
  const avisos: string[] = []
  const linhas: LinhaOfx[] = []
  for (const [, bloco] of blocos) {
    const fitId = decodificar(tag(bloco, 'FITID'))
    if (!fitId) throw new RangeError('Transação OFX sem FITID')
    const linha = {
      fitId, data: dia(tag(bloco, 'DTPOSTED')), centavos: moedaEmCentavos(tag(bloco, 'TRNAMT')),
      descricao: decodificar(tag(bloco, 'MEMO') || tag(bloco, 'NAME')),
    }
    const anterior = vistos.get(fitId)
    if (anterior) {
      // Só a duplicata é ignorada; o resto do arquivo segue.
      const igual = anterior.data === linha.data && anterior.centavos === linha.centavos && anterior.descricao === linha.descricao
      avisos.push('FITID ' + fitId + ' repetido no arquivo: ' + (igual ? 'duplicata ignorada.' : 'mantida a primeira ocorrência; a outra tem data/valor diferente e foi ignorada. Confira com o banco.'))
      continue
    }
    vistos.set(fitId, linha)
    linhas.push(linha)
  }
  const conta = extrato.match(/<BANKACCTFROM>([\s\S]*?)<\/BANKACCTFROM>/i)?.[1] ?? ''
  return { linhas, avisos, bankId: decodificar(tag(conta, 'BANKID')), acctId: decodificar(tag(conta, 'ACCTID')) }
}

export function lerExtratoOfx(texto: string): LinhaOfx[] {
  return lerExtratoOfxCompleto(texto).linhas
}

/** Só dígitos; compara pelo final (a conta cadastrada guarda apenas os 4 últimos). */
export function finalConta(acctId: string) {
  return acctId.replace(/\D/g, '').slice(-4)
}
