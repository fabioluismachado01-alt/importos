'use server'

import { revalidatePath } from 'next/cache'
import { revalidarCentral } from '@/lib/revalidar-central'
import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { alertaTabelaFinanceira, type ResultadoConta } from '@/lib/central/contas'
import { dadosClassificacao, dadosContaContabil } from '@/lib/central/plano-contas'

async function permissao(user_id: string, workspace_id: string) {
  return prisma.workspace_membro.findFirst({ where: { user_id, workspace_id, role: 'OWNER' }, select: { id: true } })
}

const negado: ResultadoConta = { ok: false, mensagem: 'Só o dono do espaço de trabalho pode alterar o plano de contas.' }
function falha(e: unknown): ResultadoConta {
  if (alertaTabelaFinanceira(e)) return { ok: false, mensagem: 'O plano de contas ainda não foi instalado neste ambiente.' }
  if (typeof e === 'object' && e && 'code' in e && e.code === 'P2002') return { ok: false, mensagem: 'Já existe uma conta com esse código.' }
  return { ok: false, mensagem: 'Não foi possível salvar. Confira os dados e tente novamente.' }
}

export async function criarContaContabil(_: ResultadoConta, formulario: FormData): Promise<ResultadoConta> {
  const { user, workspaceId: workspace_id } = await getAuthContext()
  const dados = dadosContaContabil.safeParse({ codigo: formulario.get('codigo'), nome: formulario.get('nome') })
  if (!dados.success) return { ok: false, mensagem: 'Informe o código e o nome exatamente como constam no plano da contabilidade.' }
  try {
    if (!await permissao(user.id, workspace_id)) return negado
    await prisma.fin_plano_conta.create({ data: { workspace_id, ...dados.data } })
  } catch (e) { return falha(e) }
  revalidatePath('/financeiro/fechamento')
  revalidarCentral()
  return { ok: true, mensagem: 'Conta contábil cadastrada.' }
}

export async function salvarClassificacaoCaixa(_: ResultadoConta, formulario: FormData): Promise<ResultadoConta> {
  const { user, workspaceId: workspace_id } = await getAuthContext()
  const dados = dadosClassificacao.safeParse({
    movimentoId: formulario.get('movimentoId'), debitoId: formulario.get('debitoId'), creditoId: formulario.get('creditoId'),
  })
  if (!dados.success) return { ok: false, mensagem: 'Selecione contas diferentes para débito e crédito.' }
  const { movimentoId: movimento_id, debitoId: debito_id, creditoId: credito_id } = dados.data
  try {
    if (!await permissao(user.id, workspace_id)) return negado
    const gravou = await prisma.$transaction(async (tx) => {
      const movimento = await tx.fin_movimento_caixa.findFirst({ where: { id: movimento_id, workspace_id, estorno_de_id: null }, select: { id: true } })
      if (!movimento) return false
      const contas = await tx.fin_plano_conta.count({ where: { workspace_id, id: { in: [debito_id, credito_id] } } })
      if (contas !== 2) return false
      const alteracao = { debito_id, credito_id, classificado_por: user.id }
      await tx.fin_classificacao_caixa.upsert({
        where: { movimento_id_workspace_id: { movimento_id, workspace_id } },
        create: { movimento_id, workspace_id, ...alteracao },
        update: alteracao,
      })
      return true
    })
    if (!gravou) return { ok: false, mensagem: 'Movimento ou contas indisponíveis. Estornos usam a classificação do lançamento original.' }
  } catch (e) { return falha(e) }
  revalidatePath('/financeiro/fechamento')
  revalidarCentral()
  return { ok: true, mensagem: 'Classificação salva sem alterar o valor do movimento.' }
}
