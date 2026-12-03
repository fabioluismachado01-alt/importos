// Correção por estorno (ARQUITETURA 2.1 item 3): nada é apagado; o movimento errado recebe um
// lançamento inverso ligado por estorno_de_id (um por movimento). Funções puras, sem banco.
import { z } from 'zod'
import { lerDataInformada } from './contas'

export const PREFIXO_ESTORNO = 'Estorno · '

export function lerEstorno(form: FormData, hoje: string) {
  const r = z.object({ id: z.string().min(1).max(64), motivo: z.string().trim().min(3).max(120) })
    .safeParse({ id: form.get('id'), motivo: form.get('motivo') })
  if (!r.success) throw new RangeError('Informe o motivo do estorno (3 a 120 caracteres).')
  return { ...r.data, dia: lerDataInformada(form.get('data'), hoje) }
}

export function conferirDataEstorno(diaEstorno: string, diaOriginal: string) {
  if (diaEstorno < diaOriginal) throw new RangeError('A data do estorno não pode ser anterior à do lançamento original.')
}

export const chaveEstorno = (id: string) => 'estorno:' + id

/** Movimento de caixa inverso. Baixa estornada reabre a parcela (feito pela action). */
export function movimentoCaixaEstorno(original: { id: string; tipo: string; centavos: bigint; parcela_id: string | null; descricao: string }, motivo: string) {
  if (original.tipo === 'ESTORNO') throw new RangeError('Um estorno não pode ser estornado. Lance o movimento correto.')
  if (original.centavos === BigInt(0)) throw new RangeError('Movimento sem valor.')
  return {
    tipo: 'ESTORNO' as const, centavos: -original.centavos, parcela_id: original.parcela_id,
    estorno_de_id: original.id, chave: chaveEstorno(original.id),
    descricao: (PREFIXO_ESTORNO + original.descricao + ' · ' + motivo).slice(0, 240),
  }
}

/** Chave da baixa: a 1ª mantém 'baixa:<parcela>'; depois de estorno, a nova baixa recebe sufixo. */
export function chaveBaixa(parcelaId: string, baixasAnteriores: number) {
  return baixasAnteriores === 0 ? 'baixa:' + parcelaId : 'baixa:' + parcelaId + ':' + (baixasAnteriores + 1)
}

/**
 * Plano do estorno de estoque:
 * - movimento que criou lote (entrada, saldo inicial, inventário a maior): o lote precisa estar intacto
 *   (nenhuma unidade saiu); o estorno zera o lote.
 * - movimento que baixou lotes (saída, inventário a menor): devolve cada quantidade ao seu lote.
 */
export function planoEstornoEstoque(
  original: { tipo: string; variacao: number },
  lote: { inicial: number; saldo: number } | null,
  baixas: { lote_id: string; quantidade: number }[],
) {
  if (original.tipo === 'ESTORNO') throw new RangeError('Um estorno não pode ser estornado. Lance o movimento correto.')
  if (original.variacao === 0) throw new RangeError('Este movimento não alterou o saldo; não há o que estornar.')
  if (original.variacao > 0) {
    if (!lote) throw new RangeError('Lote do movimento não encontrado.')
    if (lote.saldo !== lote.inicial) {
      throw new RangeError('Já saíram ' + (lote.inicial - lote.saldo) + ' un. deste lote. Estorne primeiro as saídas que usaram o lote.')
    }
    return { variacao: -lote.inicial, devolver: [] as { lote_id: string; quantidade: number }[] }
  }
  const total = baixas.reduce((s, b) => s + b.quantidade, 0)
  if (total !== -original.variacao) throw new RangeError('Baixas do movimento não conferem com a quantidade. Nada foi estornado.')
  return { variacao: total, devolver: baixas.map(b => ({ lote_id: b.lote_id, quantidade: b.quantidade })) }
}
