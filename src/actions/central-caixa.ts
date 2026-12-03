'use server'

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { alertaTabelaFinanceira, dateSql, hojeBrasilia, type ResultadoConta } from '@/lib/central/contas'
import { lerCaixa, lerTransferencia, saldoBanco } from '@/lib/central/caixa'

const ROTA = '/financeiro/bancos'
const erroBanco = (erro: unknown, code: string) =>
  typeof erro === 'object' && erro !== null && 'code' in erro && erro.code === code

export async function criarCaixaCentral(_: ResultadoConta, form: FormData): Promise<ResultadoConta> {
  const { workspaceId } = await getAuthContext()
  try {
    const dados = lerCaixa(form, hojeBrasilia())
    await prisma.fin_caixa.create({ data: { ...dados, workspace_id: workspaceId } })
    revalidatePath(ROTA)
    return { ok: true, mensagem: 'Conta cadastrada.' }
  } catch (e) {
    if (e instanceof RangeError) return { ok: false, mensagem: e.message }
    if (erroBanco(e, 'P2002')) return { ok: false, mensagem: 'Já existe uma conta com esse nome.' }
    if (alertaTabelaFinanceira(e)) return { ok: false, mensagem: 'Banco deste ambiente ainda não habilitado para contas bancárias.' }
    return { ok: false, mensagem: 'Não foi possível cadastrar a conta.' }
  }
}

export async function transferirCaixaCentral(_: ResultadoConta, form: FormData): Promise<ResultadoConta> {
  const { workspaceId } = await getAuthContext()
  try {
    const dados = lerTransferencia(form)
    for (let rodada = 0; rodada < 3; rodada++) {
      try {
        const repetida = await prisma.$transaction(async tx => {
          const anterior = await tx.fin_transferencia.findUnique({
            where: { workspace_id_chave: { workspace_id: workspaceId, chave: dados.chave } },
          })
          if (anterior) {
            if (anterior.origem_id !== dados.origem_id || anterior.destino_id !== dados.destino_id ||
                anterior.centavos !== dados.centavos || (anterior.descricao ?? '') !== dados.descricao) {
              throw new RangeError('O formulário já foi usado. Atualize a página e tente novamente.')
            }
            return true
          }
          const contas = await tx.fin_caixa.findMany({
            where: { workspace_id: workspaceId, id: { in: [dados.origem_id, dados.destino_id] } },
          })
          const origem = contas.find(c => c.id === dados.origem_id)
          if (!origem || contas.length !== 2) throw new RangeError('Uma das contas não está disponível neste espaço.')
          const [entradas, saidas] = await Promise.all([
            tx.fin_transferencia.aggregate({ where: { workspace_id: workspaceId, destino_id: origem.id }, _sum: { centavos: true } }),
            tx.fin_transferencia.aggregate({ where: { workspace_id: workspaceId, origem_id: origem.id }, _sum: { centavos: true } }),
          ])
          if (saldoBanco(origem.inicial_centavos, entradas._sum.centavos, saidas._sum.centavos) < dados.centavos) {
            throw new RangeError('Saldo registrado insuficiente na conta de origem.')
          }
          await tx.fin_transferencia.create({ data: { ...dados, workspace_id: workspaceId, data: dateSql(hojeBrasilia()) } })
          return false
        }, { isolationLevel: 'Serializable' })
        revalidatePath(ROTA)
        return { ok: true, mensagem: repetida ? 'Transferência já registrada.' : 'Transferência registrada apenas na Central.', proximaChave: randomUUID() }
      } catch (e) {
        if (rodada < 2 && (erroBanco(e, 'P2034') || erroBanco(e, 'P2002'))) continue
        throw e
      }
    }
  } catch (e) {
    if (e instanceof RangeError) return { ok: false, mensagem: e.message }
    if (alertaTabelaFinanceira(e)) return { ok: false, mensagem: 'Banco deste ambiente ainda não habilitado para transferências.' }
  }
  return { ok: false, mensagem: 'Não foi possível registrar a transferência. Confira o histórico antes de repetir.' }
}
