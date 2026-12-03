import type { PreviaNfeEntrada } from './nfe-entrada'
import type { CanalPedidoArquivo, PedidoArquivo } from './pedidos-arquivo'
import { conferirItensPedidoNota } from './pedidos-nota-conferencia'

export type DocumentoSaidaLote = { nome: string; nota: PreviaNfeEntrada }
export type LinhaSaidaLote = {
  nome: string
  pedido?: string
  situacao: 'compativel' | 'divergente' | 'sem_vinculo' | 'duplicada'
  pendencias: string[]
}
export type ResultadoSaidasLote = { linhas: LinhaSaidaLote[]; pedidosSemXml: string[] }

function identificarPedido(nota: PreviaNfeEntrada) {
  const pedido = nota.itens[0]?.pedidoInformado
  return pedido && nota.itens.every(item => item.pedidoInformado === pedido) ? pedido : undefined
}

/**
 * Conferência local entre os XMLs e os pedidos do marketplace selecionado.
 * Compatibilidade significa que os campos comparados coincidiram, não que a
 * nota está autorizada ou vigente. O CSV não contém valor bruto para comparar.
 */
export function conferirSaidasEmLote(pedidos: PedidoArquivo[], documentos: DocumentoSaidaLote[], canal: CanalPedidoArquivo): ResultadoSaidasLote {
  const porPedido = new Map<string, PedidoArquivo[]>()
  for (const p of pedidos) {
    if (p.canal !== canal) continue
    const registros = porPedido.get(p.pedido)
    if (registros) registros.push(p)
    else porPedido.set(p.pedido, [p])
  }

  const quantidadeChave = new Map<string, number>()
  const chavesPorPedido = new Map<string, Set<string>>()
  const candidatos = documentos.map(({ nome, nota }) => {
    quantidadeChave.set(nota.chave, (quantidadeChave.get(nota.chave) ?? 0) + 1)
    const pedido = identificarPedido(nota)
    if (pedido !== undefined && porPedido.has(pedido)) {
      const chaves = chavesPorPedido.get(pedido) ?? new Set<string>()
      chaves.add(nota.chave)
      chavesPorPedido.set(pedido, chaves)
    }
    return { nome, nota, pedido }
  })

  const linhas = candidatos.map<LinhaSaidaLote>(({ nome, nota, pedido }) => {
    const pendencias: string[] = []
    const duplicada = (quantidadeChave.get(nota.chave) ?? 0) > 1
    const candidatosPedido = pedido === undefined ? [] : porPedido.get(pedido) ?? []
    if (duplicada) pendencias.push('A mesma chave aparece em mais de um XML deste lote. Confira as cópias antes de usar.')
    if (pedido === undefined) pendencias.push('Todos os itens do XML precisam declarar o mesmo pedido para vincular automaticamente.')
    else if (!candidatosPedido.length) pendencias.push('O pedido declarado no XML não consta no CSV deste marketplace.')
    else if (candidatosPedido.length > 1) pendencias.push('O pedido aparece em mais de um registro no CSV. Confira o vínculo antes de usar.')
    if (pedido !== undefined && (chavesPorPedido.get(pedido)?.size ?? 0) > 1) {
      pendencias.push('Mais de uma chave de NF-e declara este pedido. Confira os documentos sem presumir fracionamento.')
    }
    if (nota.direcaoEmitente !== '1' || nota.finalidade !== '1') pendencias.push('O documento não é uma NF-e de saída com finalidade normal.')
    if (!nota.protocolo?.declaraAutorizacao) pendencias.push('O XML não informa um protocolo de autorização reconhecido nesta conferência.')
    if (candidatosPedido.length === 1) pendencias.push(...conferirItensPedidoNota(candidatosPedido[0], nota))

    const situacao = duplicada ? 'duplicada'
      : candidatosPedido.length === 0 ? 'sem_vinculo'
        : pendencias.length > 0 ? 'divergente' : 'compativel'
    return { nome, ...(pedido === undefined ? {} : { pedido }), situacao, pendencias }
  })
  const pedidosSemXml = [...porPedido.keys()].filter(pedido => !chavesPorPedido.has(pedido))
  return { linhas, pedidosSemXml }
}
