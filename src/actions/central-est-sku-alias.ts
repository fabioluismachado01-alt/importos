'use server'

import { revalidatePath } from 'next/cache'
import { revalidarCentral } from '@/lib/revalidar-central'
import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { dadosCriarSkuAlias, dadosRemoverSkuAlias, tabelaSkuAliasAusente, type ResultadoSkuAlias } from '@/lib/central/est-sku-alias'

const negado: ResultadoSkuAlias = { ok: false, mensagem: 'Só o dono do espaço de trabalho pode alterar os apelidos.' }
function falha(e: unknown): ResultadoSkuAlias {
  if (tabelaSkuAliasAusente(e)) return { ok: false, mensagem: 'O mapa de apelidos ainda não foi habilitado neste ambiente.' }
  if (typeof e === 'object' && e !== null && 'code' in e && e.code === 'P2002') {
    return { ok: false, mensagem: 'Já existe esse apelido para o canal no seu espaço. Remova o vínculo antigo para corrigir.' }
  }
  return { ok: false, mensagem: 'Não foi possível salvar. Confira os dados e tente novamente.' }
}

export async function criarSkuAlias(_: ResultadoSkuAlias, form: FormData): Promise<ResultadoSkuAlias> {
  const { user, workspaceId: workspace_id } = await getAuthContext()
  const entrada = dadosCriarSkuAlias.safeParse({ alias: form.get('alias'), skuInterno: form.get('skuInterno'), canal: form.get('canal') })
  if (!entrada.success) return { ok: false, mensagem: 'Selecione um canal e informe os dois SKUs exatamente como constam no arquivo e no catálogo.' }
  const { alias, skuInterno, canal } = entrada.data
  try {
    const gravou = await prisma.$transaction(async tx => {
      const dono = await tx.workspace_membro.findFirst({ where: { user_id: user.id, workspace_id, role: 'OWNER' }, select: { id: true } })
      if (!dono) return 'negado'
      const destinos = await tx.produto_catalogo.findMany({
        where: { workspace_id, ativo: true, sku_interno: skuInterno }, select: { id: true }, take: 2,
      })
      if (destinos.length !== 1) return 'sku'
      const primario = await tx.produto_catalogo.findFirst({
        where: { workspace_id, ativo: true, sku_interno: alias }, select: { id: true },
      })
      if (primario) return 'primario'
      await tx.est_sku_alias.create({ data: { workspace_id, produto_id: destinos[0].id, alias, canal } })
      return 'gravou'
    })
    if (gravou === 'negado') return negado
    if (gravou === 'sku') return { ok: false, mensagem: 'O SKU interno precisa corresponder a um único produto ativo do seu espaço.' }
    if (gravou === 'primario') return { ok: false, mensagem: 'O apelido coincide com SKU interno ativo. A prévia sempre prioriza o SKU interno exato.' }
  } catch (e) { return falha(e) }
  revalidatePath('/estoque/apelidos')
  revalidatePath('/estoque/vendas')
  revalidarCentral()
  return { ok: true, mensagem: 'Apelido cadastrado. Nenhuma baixa foi feita.' }
}

export async function removerSkuAlias(_: ResultadoSkuAlias, form: FormData): Promise<ResultadoSkuAlias> {
  const { user, workspaceId: workspace_id } = await getAuthContext()
  const entrada = dadosRemoverSkuAlias.safeParse({ aliasId: form.get('aliasId') })
  if (!entrada.success) return { ok: false, mensagem: 'Confira o apelido selecionado.' }
  try {
    const gravou = await prisma.$transaction(async tx => {
      const dono = await tx.workspace_membro.findFirst({ where: { user_id: user.id, workspace_id, role: 'OWNER' }, select: { id: true } })
      if (!dono) return 'negado'
      const { count } = await tx.est_sku_alias.deleteMany({ where: { id: entrada.data.aliasId, workspace_id } })
      return count === 1 ? 'gravou' : 'ausente'
    })
    if (gravou === 'negado') return negado
    if (gravou === 'ausente') return { ok: false, mensagem: 'Apelido não encontrado no seu espaço.' }
  } catch (e) { return falha(e) }
  revalidatePath('/estoque/apelidos')
  revalidatePath('/estoque/vendas')
  revalidarCentral()
  return { ok: true, mensagem: 'Apelido removido, sem alterar vendas ou estoque.' }
}
