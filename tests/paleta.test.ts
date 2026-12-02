// V-18/V-19: paleta Ctrl+K.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const fonte = readFileSync(join(__dirname, '..', 'src', 'components', 'busca', 'PaletaBusca.tsx'), 'utf8')

describe('paleta Ctrl+K', () => {
  it('abre com Ctrl/Cmd+K e usa o índice de rotas.ts', () => {
    expect(fonte).toMatch(/e\.ctrlKey \|\| e\.metaKey/)
    expect(fonte).toMatch(/e\.key\.toLowerCase\(\) === 'k'/)
    expect(fonte).toContain("from '@/lib/rotas'")
  })
  it('<dialog> nativo com combobox/listbox acessível', () => {
    expect(fonte).toContain('showModal()')
    expect(fonte).toContain('role="combobox"')
    expect(fonte).toContain('role="listbox"')
    expect(fonte).toContain('aria-activedescendant')
  })
  it('sem animação de abrir/fechar (atalho de teclado)', () => {
    expect(fonte).not.toMatch(/animate-|transition-(all|opacity|transform)|@keyframes|starting:/)
  })
})

// V-19: action de busca com auth, filtro por workspace e limite de 20.
import { vi, beforeEach } from 'vitest'

const chamadas: { produto: unknown[]; pedido: unknown[] } = { produto: [], pedido: [] }
vi.mock('@/lib/auth', () => ({ getAuthContext: vi.fn(async () => ({ user: { id: 'u1' }, workspaceId: 'ws-1' })) }))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    produto_catalogo: {
      findMany: vi.fn(async (args: unknown) => {
        chamadas.produto.push(args)
        return Array.from({ length: 25 }, (_, i) => ({ id: `p${i}`, nome: `Produto ${i}`, sku_interno: `SKU-${i}` }))
      }),
    },
    ml_pedido: {
      findMany: vi.fn(async (args: unknown) => {
        chamadas.pedido.push(args)
        return [{ id: 'o1', ml_order_id: '2000001234567', titulo: 'Pazinha', sku: 'PZ-2', data_compra: new Date('2026-11-30T15:00:00Z') }]
      }),
    },
  },
}))

describe('buscarNaCentral (V-19)', () => {
  beforeEach(() => { chamadas.produto = []; chamadas.pedido = [] })

  it('exige sessão e filtra pelo workspace da sessão', async () => {
    const { buscarNaCentral } = await import('../src/actions/busca')
    const { getAuthContext } = await import('@/lib/auth')
    await buscarNaCentral('pazinha')
    expect(getAuthContext).toHaveBeenCalled()
    expect(JSON.stringify(chamadas.produto[0])).toContain('"workspace_id":"ws-1"')
  })
  it('número com 6+ dígitos também procura pedido ML; texto não', async () => {
    const { buscarNaCentral } = await import('../src/actions/busca')
    await buscarNaCentral('pazinha')
    expect(chamadas.pedido).toHaveLength(0)
    const r = await buscarNaCentral('2000001234')
    expect(chamadas.pedido).toHaveLength(1)
    expect(JSON.stringify(chamadas.pedido[0])).toContain('"workspace_id":"ws-1"')
    expect(r[0]).toMatchObject({ grupo: 'Pedidos ML', titulo: 'Pedido 2000001234567', href: '/vendas/pedidos-ml?busca=PZ-2' })
  })
  it('no máximo 20 resultados, sem nome de comprador, e nada para menos de 2 letras', async () => {
    const { buscarNaCentral } = await import('../src/actions/busca')
    const r = await buscarNaCentral('2000001234')
    expect(r).toHaveLength(20)
    expect(JSON.stringify(r)).not.toMatch(/comprador/)
    expect(await buscarNaCentral('a')).toEqual([])
  })
})
