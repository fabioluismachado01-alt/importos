'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { getAuthContext } from '@/lib/auth'
import { revalidarCentral } from '@/lib/revalidar-central'

const LIMITE = 5

export async function getFornecedores() {
  const { workspaceId } = await getAuthContext()
  return prisma.fornecedor.findMany({
    where: { workspace_id: workspaceId, ativo: true },
    orderBy: { nome_empresa: 'asc' },
  })
}

export async function saveFornecedor(data: {
  id?: string
  nome_empresa: string
  contato?: string
  email?: string
  endereco?: string
  pais?: string
}) {
  const { workspaceId } = await getAuthContext()

  if (!data.id) {
    const count = await prisma.fornecedor.count({
      where: { workspace_id: workspaceId, ativo: true },
    })
    if (count >= LIMITE) {
      throw new Error(`Limite de ${LIMITE} fornecedores atingido. Remova um para adicionar outro.`)
    }
  }

  // Revisor 3: só altera fornecedor do próprio workspace
  if (data.id) {
    const { count } = await prisma.fornecedor.updateMany({
      where: { id: data.id, workspace_id: workspaceId },
      data: { nome_empresa: data.nome_empresa, contato: data.contato, email: data.email, endereco: data.endereco, pais: data.pais },
    })
    if (count === 0) throw new Error('Fornecedor não encontrado')
  }

  const result = data.id
    ? await prisma.fornecedor.findFirstOrThrow({ where: { id: data.id, workspace_id: workspaceId } })
    : await prisma.fornecedor.create({
        data: { workspace_id: workspaceId, nome_empresa: data.nome_empresa, contato: data.contato, email: data.email, endereco: data.endereco, pais: data.pais },
      })

  revalidatePath('/ferramentas/documentacao')
  revalidarCentral()
  return result
}

export async function deleteFornecedor(id: string) {
  const { workspaceId } = await getAuthContext()
  await prisma.fornecedor.updateMany({
    where: { id, workspace_id: workspaceId },
    data: { ativo: false },
  })
  revalidatePath('/ferramentas/documentacao')
  revalidarCentral()
}

export async function getProdutoPorSku(sku: string) {
  const { workspaceId } = await getAuthContext()
  return prisma.produto_catalogo.findFirst({
    where: { workspace_id: workspaceId, sku_interno: sku, ativo: true },
    select: { nome: true, descricao: true, ncm: true, custo_brl: true },
  })
}
