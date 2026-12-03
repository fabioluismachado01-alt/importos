'use server'

import { revalidatePath } from 'next/cache'
import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { dadosKit, quantidadeKit, type ResultadoKit } from '@/lib/central/est-kit'

async function alterar(form: FormData, remover: boolean, userId: string, workspace_id: string): Promise<ResultadoKit> {
  const ids = dadosKit.safeParse({ kitId: form.get('kitId'), componenteId: form.get('componenteId') })
  const quantidade = quantidadeKit.safeParse(form.get('quantidade'))
  if (!ids.success) return { ok: false, mensagem: 'Selecione dois produtos diferentes.' }
  if (!remover && !quantidade.success) return { ok: false, mensagem: 'Informe uma quantidade inteira de 1 a 1.000.000.' }
  const { kitId: kit_id, componenteId: componente_id } = ids.data
  const chave = { workspace_id, kit_id, componente_id }

  try {
    const resultado = await prisma.$transaction(async tx => {
      const dono = await tx.workspace_membro.findFirst({ where: { workspace_id, user_id: userId, role: 'OWNER' }, select: { id: true } })
      if (!dono) return { ok: false, mensagem: 'Só o dono do espaço pode editar kits.' }
      const produtos = await tx.produto_catalogo.count({ where: { workspace_id, id: { in: [kit_id, componente_id] }, ...(remover ? {} : { ativo: true }) } })
      if (produtos !== 2) return { ok: false, mensagem: 'Produtos não encontrados ou inativos no seu espaço.' }
      if (remover) {
        const { count } = await tx.est_kit_item.deleteMany({ where: chave })
        return count === 1
          ? { ok: true, mensagem: 'Componente retirado do kit. O produto permanece no catálogo.' }
          : { ok: false, mensagem: 'Este componente já não está no kit.' }
      }
      const temAninhamento = await tx.est_kit_item.findFirst({
        where: { workspace_id, OR: [{ kit_id: componente_id }, { componente_id: kit_id }] }, select: { kit_id: true },
      })
      if (temAninhamento) return { ok: false, mensagem: 'Não é possível colocar um kit dentro de outro.' }
      if (!quantidade.success) return { ok: false, mensagem: 'Quantidade inválida.' }
      const valor = quantidade.data
      await tx.est_kit_item.upsert({
        where: { workspace_id_kit_id_componente_id: chave },
        create: { ...chave, quantidade: valor },
        update: { quantidade: valor },
      })
      return { ok: true, mensagem: 'Composição salva. Nenhum saldo foi alterado.' }
    }, { isolationLevel: 'Serializable' })
    if (resultado.ok) revalidatePath('/estoque/kits')
    return resultado
  } catch (e) {
    const code = typeof e === 'object' && e !== null && 'code' in e ? e.code : null
    const mensagem = code === 'P2021' ? 'O cadastro de kits ainda não foi habilitado neste ambiente.'
      : code === 'P2034' || code === 'P2002' ? 'Houve uma edição simultânea. Confira a composição e tente novamente.'
        : 'Não foi possível salvar. Confira os dados e tente novamente.'
    return { ok: false, mensagem }
  }
}

export async function salvarKitItem(_: ResultadoKit, form: FormData): Promise<ResultadoKit> {
  const { user, workspaceId } = await getAuthContext()
  return alterar(form, false, user.id, workspaceId)
}

export async function removerKitItem(_: ResultadoKit, form: FormData): Promise<ResultadoKit> {
  const { user, workspaceId } = await getAuthContext()
  return alterar(form, true, user.id, workspaceId)
}
