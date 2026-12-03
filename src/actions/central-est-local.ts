'use server'

import { revalidatePath } from 'next/cache'
import { revalidarCentral } from '@/lib/revalidar-central'
import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { dadosCriarLocalEstoque, dadosEstadoLocalEstoque, tabelaLocalEstoqueAusente, type ResultadoLocalEstoque } from '@/lib/central/est-local'

const negado: ResultadoLocalEstoque = { ok: false, mensagem: 'Só o dono do espaço de trabalho pode alterar os locais.' }

function falha(e: unknown): ResultadoLocalEstoque {
  if (tabelaLocalEstoqueAusente(e)) return { ok: false, mensagem: 'O cadastro de locais ainda não foi habilitado neste ambiente.' }
  if (typeof e === 'object' && e !== null && 'code' in e && e.code === 'P2002') {
    return { ok: false, mensagem: 'Já existe um local com esse código no seu espaço.' }
  }
  return { ok: false, mensagem: 'Não foi possível salvar. Confira os dados e tente novamente.' }
}

export async function criarLocalEstoque(_: ResultadoLocalEstoque, formulario: FormData): Promise<ResultadoLocalEstoque> {
  const { user, workspaceId: workspace_id } = await getAuthContext()
  const dados = dadosCriarLocalEstoque.safeParse({
    codigo: formulario.get('codigo'), nome: formulario.get('nome'), tipo: formulario.get('tipo'),
  })
  if (!dados.success) return { ok: false, mensagem: 'Informe o nome e um código de até 32 caracteres, usando letras, números, hífen ou sublinhado, e selecione o tipo.' }
  try {
    const gravou = await prisma.$transaction(async tx => {
      const dono = await tx.workspace_membro.findFirst({ where: { user_id: user.id, workspace_id, role: 'OWNER' }, select: { id: true } })
      if (!dono) return false
      await tx.est_local.create({ data: { workspace_id, ...dados.data } })
      return true
    })
    if (!gravou) return negado
  } catch (e) { return falha(e) }
  revalidatePath('/estoque/locais')
  revalidarCentral()
  return { ok: true, mensagem: 'Local cadastrado. O saldo de estoque não mudou.' }
}

export async function salvarEstadoLocalEstoque(_: ResultadoLocalEstoque, formulario: FormData): Promise<ResultadoLocalEstoque> {
  const { user, workspaceId: workspace_id } = await getAuthContext()
  const dados = dadosEstadoLocalEstoque.safeParse({ localId: formulario.get('localId'), ativo: formulario.get('ativo') })
  if (!dados.success) return { ok: false, mensagem: 'Confira o local selecionado.' }
  const { localId: id, ativo } = dados.data
  try {
    const gravou = await prisma.$transaction(async tx => {
      const dono = await tx.workspace_membro.findFirst({ where: { user_id: user.id, workspace_id, role: 'OWNER' }, select: { id: true } })
      if (!dono) return 'negado'
      const { count } = await tx.est_local.updateMany({ where: { id, workspace_id }, data: { ativo } })
      return count === 1 ? 'gravou' : 'ausente'
    })
    if (gravou === 'negado') return negado
    if (gravou === 'ausente') return { ok: false, mensagem: 'Local não encontrado no seu espaço.' }
  } catch (e) { return falha(e) }
  revalidatePath('/estoque/locais')
  revalidarCentral()
  return { ok: true, mensagem: ativo ? 'Local reativado.' : 'Local desativado, sem apagar o cadastro.' }
}
