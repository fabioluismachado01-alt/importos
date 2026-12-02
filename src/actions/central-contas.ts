'use server'

import { revalidatePath } from 'next/cache'
import { randomUUID } from 'node:crypto'
import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { alertaTabelaFinanceira, dateSql, hojeBrasilia, lerConta, type ResultadoConta } from '@/lib/central/contas'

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
    return { ok: true, mensagem: 'Conta cadastrada.', proximaChave: randomUUID() }
  } catch (erro) {
    if (erro instanceof RangeError) return { ok: false, mensagem: erro.message }
    if (alertaTabelaFinanceira(erro)) return { ok: false, mensagem: 'O ambiente ainda não está habilitado para gravar contas.' }
    if (typeof erro === 'object' && erro !== null && 'code' in erro && erro.code === 'P2002') {
      const chave = form.get('chave')
      if (typeof chave === 'string' && await prisma.fin_conta.findFirst({ where: { workspace_id: workspaceId, chave }, select: { id: true } })) {
        revalidatePath(ROTA)
        return { ok: true, mensagem: 'Esta conta já estava cadastrada.', proximaChave: randomUUID() }
      }
    }
    return { ok: false, mensagem: 'Não foi possível cadastrar a conta. Tente novamente.' }
  }
}

export async function liquidarParcelaCentral(_: ResultadoConta, form: FormData): Promise<ResultadoConta> {
  const { workspaceId } = await getAuthContext()
  const id = form.get('parcela')
  if (typeof id !== 'string' || !id || id.length > 64) return { ok: false, mensagem: 'Parcela inválida.' }
  try {
    const r = await prisma.fin_parcela.updateMany({
      where: { id, workspace_id: workspaceId, liquidada_em: null },
      data: { liquidada_em: dateSql(hojeBrasilia()) },
    })
    if (r.count !== 1) return { ok: false, mensagem: 'Parcela não encontrada ou já baixada.' }
    revalidatePath(ROTA)
    return { ok: true, mensagem: 'Baixa registrada apenas na Central.' }
  } catch (erro) {
    if (alertaTabelaFinanceira(erro)) return { ok: false, mensagem: 'O ambiente ainda não está habilitado para gravar contas.' }
    return { ok: false, mensagem: 'Não foi possível dar baixa nesta parcela.' }
  }
}
