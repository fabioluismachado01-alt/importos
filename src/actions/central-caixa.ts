'use server'

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { revalidarCentral } from '@/lib/revalidar-central'
import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { alertaTabelaFinanceira, dateSql, diaIso, hojeBrasilia, lerDataInformada, type ResultadoConta } from '@/lib/central/contas'
import { avisoSaldo, lerCaixa, lerTransferencia } from '@/lib/central/caixa'
import { lerRendimento } from '@/lib/central/movimentos-caixa'
import { calcularSaldoCaixa, emCaixaSerial, erroCaixa as erroBanco } from '@/lib/central/saldo-caixa-server'

const ROTA = '/financeiro/bancos'

export async function criarCaixaCentral(_: ResultadoConta, form: FormData): Promise<ResultadoConta> {
  const { workspaceId } = await getAuthContext()
  try {
    const dados = lerCaixa(form, hojeBrasilia())
    await prisma.fin_caixa.create({ data: { ...dados, workspace_id: workspaceId } })
    revalidatePath(ROTA)
    revalidarCentral()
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
    const dia = lerDataInformada(form.get('data'), hojeBrasilia())
    let aviso: string | undefined
    for (let rodada = 0; rodada < 3; rodada++) {
      aviso = undefined
      try {
        const repetida = await prisma.$transaction(async tx => {
          const anterior = await tx.fin_transferencia.findUnique({
            where: { workspace_id_chave: { workspace_id: workspaceId, chave: dados.chave } },
          })
          if (anterior) {
            if (anterior.origem_id !== dados.origem_id || anterior.destino_id !== dados.destino_id ||
                anterior.centavos !== dados.centavos || (anterior.descricao ?? '') !== dados.descricao ||
                diaIso(anterior.data) !== dia) {
              throw new RangeError('O formulário já foi usado. Atualize a página e tente novamente.')
            }
            return true
          }
          const contas = await tx.fin_caixa.findMany({
            where: { workspace_id: workspaceId, id: { in: [dados.origem_id, dados.destino_id] } },
          })
          const origem = contas.find(c => c.id === dados.origem_id)
          if (!origem || contas.length !== 2) throw new RangeError('Uma das contas não está disponível neste espaço.')
          if (contas.some(c => dia < diaIso(c.aberta_em))) throw new RangeError('A data é anterior à abertura de uma das contas.')
          aviso = avisoSaldo(origem.nome, await calcularSaldoCaixa(tx, origem), dados.centavos)
          await tx.fin_transferencia.create({ data: { ...dados, workspace_id: workspaceId, data: dateSql(dia) } })
          return false
        }, { isolationLevel: 'Serializable' })
        revalidatePath(ROTA)
        revalidarCentral()
        return { ok: true, mensagem: repetida ? 'Transferência já registrada.' : 'Transferência registrada apenas na Central.', proximaChave: randomUUID(), aviso }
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


export async function registrarRendimentoCentral(_: ResultadoConta, form: FormData): Promise<ResultadoConta> {
  const { workspaceId, user } = await getAuthContext()
  try {
    const dados = lerRendimento(form)
    const dia = lerDataInformada(form.get('data'), hojeBrasilia())
    const repetido = await emCaixaSerial(async tx => {
      const registrado = await tx.fin_movimento_caixa.findUnique({
        where: { workspace_id_chave: { workspace_id: workspaceId, chave: dados.chave } },
      })
      if (registrado) {
        if (registrado.tipo !== 'RENDIMENTO' || registrado.conta_id !== dados.conta_id ||
            registrado.centavos !== dados.centavos || registrado.descricao !== dados.descricao ||
            diaIso(registrado.data) !== dia) {
          throw new RangeError('Este formulário já foi usado. Atualize a página.')
        }
        return true
      }
      const conta = await tx.fin_caixa.findFirst({ where: { id: dados.conta_id, workspace_id: workspaceId, tipo: 'INVESTIMENTO' } })
      if (!conta) throw new RangeError('Selecione uma conta de investimento deste espaço.')
      if (dia < diaIso(conta.aberta_em)) throw new RangeError('A data é anterior à abertura do investimento.')
      await tx.fin_movimento_caixa.create({
        data: {
          ...dados, workspace_id: workspaceId, registrado_por: user.id,
          tipo: 'RENDIMENTO', data: dateSql(dia),
        },
      })
      return false
    })
    revalidatePath(ROTA)
    revalidarCentral()
    return { ok: true, mensagem: repetido ? 'Rendimento já registrado.' : 'Rendimento registrado na Central.', proximaChave: randomUUID() }
  } catch (e) {
    if (e instanceof RangeError) return { ok: false, mensagem: e.message }
    if (alertaTabelaFinanceira(e)) return { ok: false, mensagem: 'Este ambiente ainda não está habilitado para registrar rendimentos.' }
    return { ok: false, mensagem: 'Não foi possível registrar o rendimento. Confira o histórico antes de repetir.' }
  }
}
