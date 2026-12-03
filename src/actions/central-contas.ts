'use server'

import { revalidatePath } from 'next/cache'
import { revalidarCentral } from '@/lib/revalidar-central'
import { randomUUID } from 'node:crypto'
import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { alertaTabelaFinanceira, dateSql, diaIso, hojeBrasilia, lerConta, lerDataInformada, type ResultadoConta } from '@/lib/central/contas'

import { movimentoDeBaixa } from '@/lib/central/movimentos-caixa'
import { calcularSaldoCaixa, emCaixaSerial } from '@/lib/central/saldo-caixa-server'
import { avisoSaldo } from '@/lib/central/caixa'
import { chaveBaixa } from '@/lib/central/estorno'

const ROTA = '/financeiro/contas'

export async function criarContaCentral(_: ResultadoConta, form: FormData): Promise<ResultadoConta> {
  const { workspaceId } = await getAuthContext()
  try {
    const { parcelas, emissao, ...dados } = lerConta(form)
    await prisma.fin_conta.create({
      data: {
        ...dados,
        workspace_id: workspaceId,
        emissao: dateSql(emissao),
        parcelas: { create: parcelas.map(p => ({
          numero: p.numero, vencimento: dateSql(p.vencimento), valor_centavos: BigInt(p.valorCentavos),
        })) },
      },
    })
    revalidatePath(ROTA)
    revalidarCentral()
    return { ok: true, mensagem: 'Conta cadastrada.', proximaChave: randomUUID() }
  } catch (erro) {
    if (erro instanceof RangeError) return { ok: false, mensagem: erro.message }
    if (alertaTabelaFinanceira(erro)) return { ok: false, mensagem: 'O ambiente ainda não está habilitado para gravar contas.' }
    if (typeof erro === 'object' && erro !== null && 'code' in erro && erro.code === 'P2002') {
      const chave = form.get('chave')
      if (typeof chave === 'string' && await prisma.fin_conta.findFirst({ where: { workspace_id: workspaceId, chave }, select: { id: true } })) {
        revalidatePath(ROTA)
        revalidarCentral()
        return { ok: true, mensagem: 'Esta conta já estava cadastrada.', proximaChave: randomUUID() }
      }
    }
    return { ok: false, mensagem: 'Não foi possível cadastrar a conta. Tente novamente.' }
  }
}

export async function liquidarParcelaCentral(_: ResultadoConta, form: FormData): Promise<ResultadoConta> {
  const { workspaceId, user } = await getAuthContext()
  const id = form.get('parcela')
  const contaId = form.get('conta_bancaria') ?? ''
  if (typeof id !== 'string' || !id || id.length > 64) return { ok: false, mensagem: 'Parcela inválida.' }
  if (typeof contaId !== 'string' || contaId.length > 64) return { ok: false, mensagem: 'Conta bancária inválida.' }
  try {
    const dia = lerDataInformada(form.get('data'), hojeBrasilia())
    let aviso: string | undefined
    const data = dateSql(dia)
    await emCaixaSerial(async tx => {
      aviso = undefined
      if (contaId) {
        const [parcela, conta] = await Promise.all([
          tx.fin_parcela.findFirst({
            where: { id, workspace_id: workspaceId, liquidada_em: null },
            include: { conta: { select: { tipo: true, descricao: true } } },
          }),
          tx.fin_caixa.findFirst({ where: { id: contaId, workspace_id: workspaceId } }),
        ])
        if (!parcela) throw new RangeError('Parcela não encontrada ou já baixada.')
        if (!conta) throw new RangeError('Conta bancária não encontrada neste espaço.')
        if (dia < diaIso(conta.aberta_em)) throw new RangeError('A data da baixa é anterior à abertura da conta bancária.')
        const movimento = movimentoDeBaixa(parcela.conta.tipo, parcela.valor_centavos)
        if (movimento.centavos < BigInt(0)) aviso = avisoSaldo(conta.nome, await calcularSaldoCaixa(tx, conta), -movimento.centavos)
        const anteriores = await tx.fin_movimento_caixa.count({ where: { workspace_id: workspaceId, parcela_id: id, tipo: { in: ['PAGAMENTO', 'RECEBIMENTO'] } } })
        await tx.fin_movimento_caixa.create({
          data: {
            ...movimento, workspace_id: workspaceId, conta_id: contaId, parcela_id: id,
            chave: chaveBaixa(id, anteriores), data, descricao: parcela.conta.descricao, registrado_por: user.id,
          },
        })
      }
      const r = await tx.fin_parcela.updateMany({
        where: { id, workspace_id: workspaceId, liquidada_em: null }, data: { liquidada_em: data },
      })
      if (r.count !== 1) throw new RangeError('Parcela não encontrada ou já baixada.')
    })
    revalidatePath(ROTA)
    revalidatePath('/financeiro/ofx')
    revalidarCentral()
    if (contaId) revalidatePath('/financeiro/bancos')
    return { ok: true, mensagem: contaId ? 'Baixa e saldo atualizados na Central.' : 'Baixa registrada sem vincular conta bancária.', aviso }
  } catch (erro) {
    if (erro instanceof RangeError) return { ok: false, mensagem: erro.message }
    if (alertaTabelaFinanceira(erro)) return { ok: false, mensagem: 'O ambiente ainda não está habilitado para gravar esta baixa.' }
    return { ok: false, mensagem: 'Não foi possível dar baixa nesta parcela. Confira se ela continua em aberto.' }
  }
}
