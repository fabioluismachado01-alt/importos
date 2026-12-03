import { lerPreviaNfe, validarChaveNfe, type ItemNfeEntrada, type PreviaNfeEntrada } from './nfe-entrada'

export function lerDevolucaoNfe(xml: string) {
  const nota = lerPreviaNfe(xml)
  if (nota.finalidade !== '4') throw new RangeError('O XML não declara finalidade de devolução (finNFe 4).')
  return nota
}
function fluxo(nota: PreviaNfeEntrada) {
  return nota.direcaoEmitente === '1'
    ? [nota.docEmitente, nota.docDestinatario]
    : [nota.docDestinatario, nota.docEmitente]
}
function quantidades(itens: ItemNfeEntrada[]) {
  const soma = new Map<string, { quantidade: bigint; codigo: string; unidade: string }>()
  for (const i of itens) {
    const unidade = i.unidade.trim().toUpperCase()
    const chave = JSON.stringify([i.codigo, unidade])
    const anterior = soma.get(chave)?.quantidade ?? BigInt(0)
    const [inteiro, fracao = ''] = i.quantidade.split('.')
    soma.set(chave, { quantidade: anterior + BigInt(inteiro + fracao.padEnd(4, '0')), codigo: i.codigo, unidade })
  }
  return soma
}
export function conferirDevolucaoNfe(nota: PreviaNfeEntrada, original: PreviaNfeEntrada | null = null) {
  const alertas: string[] = []
  const referencias = new Set<string>()
  for (const ref of nota.referenciasNfe ?? []) {
    try { validarChaveNfe(ref) } catch { alertas.push('Há uma referência com chave de NF-e inválida.'); continue }
    if (ref.slice(20,22)!=='55') { alertas.push('Há referência a uma chave que não é de NF-e modelo 55.'); continue }
    if (ref === nota.chave) { alertas.push('A nota aponta para a própria chave.'); continue }
    if (referencias.has(ref)) alertas.push('Há referências repetidas no XML.')
    referencias.add(ref)
  }
  if (!referencias.size) alertas.push('O XML não contém chave válida de uma NF-e 55 de origem. Documentos de outros modelos não são conferidos aqui.')
  if (nota.diferencaProdutos !== 0) alertas.push('O total dos produtos da devolução diverge da soma dos itens.')
  const chaveConfere = !!original && referencias.has(original.chave)
  if (original) {
    if (!chaveConfere) alertas.push('A chave do XML de origem não consta entre as referências válidas da devolução.')
    else {
      if (original.ambiente !== nota.ambiente) alertas.push('Os XMLs declaram ambientes diferentes.')
      if (original.emissao > nota.emissao) alertas.push('A nota de origem foi emitida depois da devolução.')
      if (original.finalidade === '4') alertas.push('O XML de origem também declara finalidade de devolução.')
      const [origem, destino] = fluxo(original)
      const [retOrigem, retDestino] = fluxo(nota)
      if (origem !== retDestino || destino !== retOrigem) alertas.push('As partes e o sentido dos XMLs não se correspondem nesta comparação. Confira a operação.')
      if (referencias.size > 1) alertas.push('Há mais de uma NF-e referenciada; confira todas as origens. A soma das quantidades não é comparada com um único XML.')
      else {
        const origemPorItem = quantidades(original.itens)
        for (const [chave, item] of quantidades(nota.itens)) {
          const anterior = origemPorItem.get(chave)
          if (!anterior) alertas.push('Código '+item.codigo+' ('+item.unidade+'): sem correspondência exata de código e unidade na origem.')
          else if (item.quantidade > anterior.quantidade) alertas.push('Código '+item.codigo+' ('+item.unidade+'): a soma devolvida supera a quantidade da nota de origem.')
        }
      }
    }
  }
  return { alertas: [...new Set(alertas)], referencias: [...referencias], chaveConfere }
}
