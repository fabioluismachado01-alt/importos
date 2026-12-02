// Importação de extratos OFX em texto. Não concilia nem grava lançamentos.
export type LinhaOfx = { fitId: string; data: string; centavos: number; descricao: string }

function tag(texto: string, nome: string) {
  return texto.match(new RegExp('<' + nome + '>\\s*([^<\\r\\n]+)', 'i'))?.[1]?.trim() ?? ''
}

function decodificar(valor: string) {
  const entidades: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
  return valor.replace(/&(amp|lt|gt|quot|apos);/gi, (_, entidade: string) => entidades[entidade.toLowerCase()])
}

function moedaEmCentavos(valor: string) {
  const m = /^([+-]?)(\d+)(?:\.(\d{1,2}))?$/.exec(valor)
  if (!m) throw new RangeError('Valor OFX inválido')
  const magnitude = Number(m[2]) * 100 + Number((m[3] ?? '').padEnd(2, '0'))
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

export function lerExtratoOfx(texto: string): LinhaOfx[] {
  if (texto.length > 10_000_000) throw new RangeError('Extrato OFX grande demais')
  const extratos = [...texto.matchAll(/<STMTRS>([\s\S]*?)<\/STMTRS>/gi)]
  if (extratos.length !== 1) throw new RangeError('Informe um extrato OFX bancário de uma única conta')
  const extrato = extratos[0][1]
  if (tag(extrato, 'CURDEF').toUpperCase() !== 'BRL') throw new RangeError('Extrato precisa estar em BRL')
  const lista = extrato.match(/<BANKTRANLIST>([\s\S]*?)<\/BANKTRANLIST>/i)?.[1]
  if (lista === undefined) throw new RangeError('Lista de transações não encontrada no extrato')
  const blocos = [...lista.matchAll(/<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi)]
  if ((lista.match(/<STMTTRN>/gi)?.length ?? 0) !== blocos.length) throw new RangeError('Transação OFX incompleta')
  const vistos = new Set<string>()
  return blocos.map(([, bloco]) => {
    const fitId = decodificar(tag(bloco, 'FITID'))
    if (!fitId || vistos.has(fitId)) throw new RangeError('FITID OFX ausente ou repetido')
    vistos.add(fitId)
    return {
      fitId, data: dia(tag(bloco, 'DTPOSTED')), centavos: moedaEmCentavos(tag(bloco, 'TRNAMT')),
      descricao: decodificar(tag(bloco, 'MEMO') || tag(bloco, 'NAME')),
    }
  })
}
