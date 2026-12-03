'use server'

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { revalidarCentral } from '@/lib/revalidar-central'
import { getAuthContext } from '@/lib/auth'
import { alertaTabelaFinanceira, dateSql, diaIso, hojeBrasilia, type ResultadoConta } from '@/lib/central/contas'
import { avisoSaldo } from '@/lib/central/caixa'
import { chaveEstorno, conferirDataEstorno, lerEstorno, movimentoCaixaEstorno, PREFIXO_ESTORNO } from '@/lib/central/estorno'
import { estornarMovimentoEstoqueTx } from '@/lib/central/estoque-server'
import { calcularSaldoCaixa, emCaixaSerial, erroCaixa } from '@/lib/central/saldo-caixa-server'

function falha(e: unknown): ResultadoConta {
  if (e instanceof RangeError) return { ok: false, mensagem: e.message }
  if (erroCaixa(e, 'P2002')) return { ok: false, mensagem: 'Este lançamento já foi estornado. Confira o histórico.' }
  if (alertaTabelaFinanceira(e)) return { ok: false, mensagem: 'Este ambiente ainda não está habilitado para estornos.' }
  return { ok: false, mensagem: 'Não foi possível estornar. Confira o histórico antes de repetir.' }
}

/** Estorna rendimento ou baixa (pagamento/recebimento). A baixa estornada reabre a parcela e libera a linha do OFX. */
export async function estornarMovimentoCaixa(_: ResultadoConta, form: FormData): Promise<ResultadoConta> {
  const { workspaceId, user } = await getAuthContext()
  try {
    const e = lerEstorno(form, hojeBrasilia())
    let aviso: string | undefined
    const repetido = await emCaixaSerial(async tx => {
      aviso = undefined
      const original = await tx.fin_movimento_caixa.findFirst({
        where: { id: e.id, workspace_id: workspaceId },
        include: { estorno: { select: { id: true } }, conta: true },
      })
      if (!original) throw new RangeError('Movimento não encontrado neste espaço.')
      if (original.estorno) return true
      conferirDataEstorno(e.dia, diaIso(original.data))
      const inverso = movimentoCaixaEstorno(original, e.motivo)
      await tx.fin_movimento_caixa.create({
        data: { ...inverso, workspace_id: workspaceId, conta_id: original.conta_id, data: dateSql(e.dia), registrado_por: user.id },
      })
      if (original.parcela_id) {
        const r = await tx.fin_parcela.updateMany({
          where: { id: original.parcela_id, workspace_id: workspaceId, liquidada_em: { not: null } }, data: { liquidada_em: null },
        })
        if (r.count !== 1) throw new RangeError('A parcela desta baixa não está baixada. Nada foi estornado.')
        await tx.fin_conciliacao_ofx.updateMany({
          where: { workspace_id: workspaceId, conta_id: original.conta_id, parcela_id: original.parcela_id, fitid_ativo: { not: null } },
          data: { fitid_ativo: null },
        })
      }
      if (inverso.centavos < BigInt(0)) aviso = avisoSaldo(original.conta.nome, await calcularSaldoCaixa(tx, original.conta), -inverso.centavos)
      return false
    })
    revalidatePath('/financeiro/bancos'); revalidatePath('/financeiro/contas'); revalidatePath('/financeiro/ofx'); revalidatePath('/financeiro/projecao')
    revalidarCentral()
    return { ok: true, mensagem: repetido ? 'Este movimento já estava estornado.' : 'Estorno lançado. O original continua no histórico.', aviso }
  } catch (e) { return falha(e) }
}

/** Estorna uma transferência interna com a transferência inversa (destino → origem). */
export async function estornarTransferenciaCaixa(_: ResultadoConta, form: FormData): Promise<ResultadoConta> {
  const { workspaceId } = await getAuthContext()
  try {
    const e = lerEstorno(form, hojeBrasilia())
    let aviso: string | undefined
    const repetido = await emCaixaSerial(async tx => {
      aviso = undefined
      const original = await tx.fin_transferencia.findFirst({
        where: { id: e.id, workspace_id: workspaceId },
        include: { estorno: { select: { id: true } }, destino: true },
      })
      if (!original) throw new RangeError('Transferência não encontrada neste espaço.')
      if (original.estorno) return true
      if (original.estorno_de_id) throw new RangeError('Um estorno não pode ser estornado. Lance a transferência correta.')
      conferirDataEstorno(e.dia, diaIso(original.data))
      await tx.fin_transferencia.create({ data: {
        workspace_id: workspaceId, chave: chaveEstorno(original.id), origem_id: original.destino_id, destino_id: original.origem_id,
        centavos: original.centavos, data: dateSql(e.dia), estorno_de_id: original.id,
        descricao: (PREFIXO_ESTORNO + (original.descricao ?? 'transferência') + ' · ' + e.motivo).slice(0, 240),
      } })
      aviso = avisoSaldo(original.destino.nome, await calcularSaldoCaixa(tx, original.destino), original.centavos)
      return false
    })
    revalidatePath('/financeiro/bancos'); revalidatePath('/financeiro/projecao')
    revalidarCentral()
    return { ok: true, mensagem: repetido ? 'Esta transferência já estava estornada.' : 'Transferência estornada. A original continua no histórico.', aviso, proximaChave: randomUUID() }
  } catch (e) { return falha(e) }
}

/** Estorna um movimento de estoque (entrada, saldo inicial, saída, inventário) por lançamento inverso. */
export async function estornarMovimentoEstoque(_: ResultadoConta, form: FormData): Promise<ResultadoConta> {
  const { workspaceId, user } = await getAuthContext()
  try {
    const e = lerEstorno(form, hojeBrasilia())
    const feito = await emCaixaSerial(tx => estornarMovimentoEstoqueTx(tx, { workspaceId, userId: user.id, data: dateSql(e.dia) }, e.id, e.motivo))
    revalidatePath('/estoque/movimentacoes')
    revalidarCentral()
    return { ok: true, mensagem: feito ? 'Estorno lançado no estoque. O original continua no histórico.' : 'Este movimento já estava estornado.' }
  } catch (e) {
    if (erroCaixa(e, 'P2002')) return { ok: false, mensagem: 'Este movimento já foi estornado. Confira o histórico.' }
    return falha(e)
  }
}
