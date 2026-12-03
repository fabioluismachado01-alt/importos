'use server'

import { createHash, randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { revalidarCentral } from '@/lib/revalidar-central'
import { getAuthContext } from '@/lib/auth'
import { alertaTabelaFinanceira, dateSql, hojeBrasilia, lerDataInformada, type ResultadoConta } from '@/lib/central/contas'
import { lerMovimentoEstoque } from '@/lib/central/estoque'
import { gravarMovimentoEstoqueTx } from '@/lib/central/estoque-server'
import { emCaixaSerial, erroCaixa } from '@/lib/central/saldo-caixa-server'

const ROTA = '/estoque/movimentacoes'

export async function registrarMovimentoEstoque(_: ResultadoConta, form: FormData): Promise<ResultadoConta> {
  const { workspaceId, user } = await getAuthContext()
  try {
    const d = lerMovimentoEstoque(form)
    const dia = lerDataInformada(form.get('data'), hojeBrasilia())
    const assinatura = createHash('sha256').update(JSON.stringify([d.produto_id, d.tipo, d.quantidade, d.custoUn?.toString() ?? '', d.observacao, dia])).digest('hex')
    const repetido = await emCaixaSerial(async tx => {
      const existente = await tx.est_movimento.findUnique({
        where: { workspace_id_chave: { workspace_id: workspaceId, chave: d.chave } }, select: { assinatura: true },
      })
      if (existente) {
        if (existente.assinatura !== assinatura) throw new RangeError('Este formulário já foi usado. Atualize a página.')
        return true
      }
      const produto = await tx.produto_catalogo.findFirst({
        where: { id: d.produto_id, workspace_id: workspaceId, ativo: true }, select: { id: true },
      })
      if (!produto) throw new RangeError('Produto não encontrado ou inativo neste espaço.')
      await gravarMovimentoEstoqueTx(tx, { workspaceId, produtoId: produto.id, userId: user.id, data: dateSql(dia) }, d, assinatura)
      return false
    })
    revalidatePath(ROTA)
    revalidarCentral()
    return { ok: true, mensagem: repetido ? 'Movimento já registrado.' : 'Movimento registrado na Central.', proximaChave: randomUUID() }
  } catch (e) {
    if (e instanceof RangeError) return { ok: false, mensagem: e.message }
    if (erroCaixa(e, 'P2002')) return { ok: false, mensagem: 'O movimento pode já ter sido registrado. Confira o histórico.' }
    if (alertaTabelaFinanceira(e)) return { ok: false, mensagem: 'Este ambiente ainda não está habilitado para gravar estoque.' }
    return { ok: false, mensagem: 'Não foi possível gravar o movimento. Confira o histórico.' }
  }
}
