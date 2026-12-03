'use server'

// V-19: busca da paleta Ctrl+K no banco (ARQUITETURA.md 3.3). Só leitura, com
// sessão e filtro pelo workspace do usuário; no máximo 20 resultados no total.
// Produto por SKU (inclui aliases) ou nome; pedido do Mercado Livre pelo número.
// Não devolve nome de comprador (dado pessoal).
import { prisma } from '@/lib/prisma'
import { getAuthContext } from '@/lib/auth'

export interface ResultadoBusca {
  id: string
  grupo: 'Produtos' | 'Pedidos ML'
  titulo: string
  detalhe?: string
  href: string
  /** Qual texto tem nome de produto: o modo privacidade esconde a partir do nível 1. */
  sensivel?: 'titulo' | 'detalhe'
}

const LIMITE = 20

export async function buscarNaCentral(consulta: string): Promise<ResultadoBusca[]> {
  const { workspaceId } = await getAuthContext()
  const q = String(consulta ?? '').trim().slice(0, 80)
  if (q.length < 2) return []

  const soDigitos = /^\d{6,}$/.test(q)

  const [produtos, pedidos] = await Promise.all([
    prisma.produto_catalogo.findMany({
      where: {
        workspace_id: workspaceId,
        ativo: true,
        OR: [
          { sku_interno: { contains: q, mode: 'insensitive' } },
          { sku_alias: { contains: q, mode: 'insensitive' } },
          { nome: { contains: q, mode: 'insensitive' } },
        ],
      },
      select: { id: true, nome: true, sku_interno: true },
      orderBy: { nome: 'asc' },
      take: LIMITE,
    }),
    soDigitos
      ? prisma.ml_pedido.findMany({
          where: { workspace_id: workspaceId, ml_order_id: { startsWith: q } },
          select: { id: true, ml_order_id: true, titulo: true, sku: true, data_compra: true },
          orderBy: { data_compra: 'desc' },
          take: LIMITE,
        })
      : Promise.resolve([]),
  ])

  const data = (d: Date) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(d)

  const rPedidos: ResultadoBusca[] = pedidos.map((p) => ({
    id: `pedido:${p.id}`,
    grupo: 'Pedidos ML',
    titulo: `Pedido ${p.ml_order_id}`,
    detalhe: `${data(p.data_compra)} · ${p.titulo}`,
    href: `/vendas/pedidos-ml?busca=${encodeURIComponent(p.sku || p.titulo)}`,
    sensivel: 'detalhe',
  }))
  const rProdutos: ResultadoBusca[] = produtos.map((p) => ({
    id: `produto:${p.id}`,
    grupo: 'Produtos',
    titulo: p.nome,
    detalhe: p.sku_interno ? `SKU ${p.sku_interno}` : 'Sem SKU',
    href: `/estoque/produtos?busca=${encodeURIComponent(p.sku_interno || p.nome)}`,
    sensivel: 'titulo',
  }))

  return [...rPedidos, ...rProdutos].slice(0, LIMITE)
}
