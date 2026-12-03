import 'server-only'

import { prisma } from '@/lib/prisma'
import { orientarSkuAlias, tabelaSkuAliasAusente } from './est-sku-alias'
import type { PreviaVenda } from './vendas-estoque'

/**
 * Consulta separada e posterior à transação do plano. Nunca é executada na
 * confirmação. Se o cadastro aditivo ainda não existir, preserva a prévia antiga.
 */
export async function orientarApelidosNaPrevia(workspace_id: string, linhas: PreviaVenda[]) {
  const afetadas = linhas.filter(l => l.resultado === 'BLOQUEADA' && l.skuBloqueio === 'AUSENTE')
  if (!afetadas.length) return linhas
  try {
    const vinculos = await prisma.est_sku_alias.findMany({
      where: {
        workspace_id,
        OR: afetadas.map(l => ({ canal: l.canal, alias: l.sku })),
        produto: { workspace_id, ativo: true, sku_interno: { not: null } },
      },
      select: { canal: true, alias: true, produto: { select: { sku_interno: true } } },
    })
    const candidatos = vinculos.flatMap(v => v.produto.sku_interno?.trim() === v.produto.sku_interno && v.produto.sku_interno
      ? [{ canal: v.canal, alias: v.alias, skuInterno: v.produto.sku_interno }]
      : [])
    if (!candidatos.length) return linhas
    const quantidade = await prisma.produto_catalogo.groupBy({
      by: ['sku_interno'],
      where: { workspace_id, ativo: true, sku_interno: { in: [...new Set(candidatos.map(v => v.skuInterno))] } },
      _count: { sku_interno: true },
    })
    const unicos = new Set(quantidade.filter(x => x._count.sku_interno === 1).map(x => x.sku_interno))
    return orientarSkuAlias(linhas, candidatos.filter(c => unicos.has(c.skuInterno)))
  } catch (e) {
    if (tabelaSkuAliasAusente(e)) return linhas
    throw e
  }
}
