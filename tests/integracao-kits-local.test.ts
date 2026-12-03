// Fluxo das ações sobre PostgreSQL fictício, nunca em URL remota.
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { hostLocal } = require('../scripts/central/so-banco-local.cjs') as { hostLocal: (v: string) => boolean }
  const url = process.env.ENSAIO_DB_URL ?? ''
  return { url, ativo: Boolean(url && hostLocal(url)), ctx: { workspaceId: '', user: { id: '' } } }
})
vi.mock('@/lib/auth', () => ({ getAuthContext: async () => h.ctx }))
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }))
vi.mock('@/lib/prisma', async () => {
  const { PrismaClient } = await import('@prisma/client')
  return { prisma: new PrismaClient({ datasourceUrl: h.ativo ? h.url : 'postgresql://sem-acesso@localhost:1/x' }) }
})

import { removerKitItem, salvarKitItem } from '@/actions/central-est-kit'
import { dadosKit, quantidadeKit } from '@/lib/central/est-kit'
import { prisma } from '@/lib/prisma'

const inicial = { ok: false, mensagem: '' }
function form(kitId: string, componenteId: string, quantidade = '2') {
  const dados = new FormData()
  for (const [k, v] of Object.entries({ kitId, componenteId, quantidade })) dados.set(k, v)
  return dados
}

it('valida quantidades exatas e não aceita o próprio kit como componente', () => {
  for (const invalida of ['0', '-1', '2.3', '01', '2e3', '1000001', 'Infinity']) {
    expect(quantidadeKit.safeParse(invalida).success, invalida).toBe(false)
  }
  expect(quantidadeKit.parse('1000000')).toBe(1_000_000)
  expect(dadosKit.safeParse({ kitId: 'id-1', componenteId: 'id-1' }).success).toBe(false)
})

describe.skipIf(!h.ativo)('Composição de kits, sem mexer no estoque', () => {
  const workspace_id = 'kits-' + randomUUID()
  const outro = 'kits-' + randomUUID()
  const kit = 'k-' + randomUUID()
  const componente = 'c-' + randomUUID()
  const c2 = 'c-' + randomUUID()
  const inativo = 'i-' + randomUUID()
  const externo = 'e-' + randomUUID()
  let dono: string, membro: string
  beforeAll(async () => {
    for (const id of [workspace_id, outro]) await prisma.workspace.create({ data: { id, slug: id, nome: 'Empresa fictícia' } })
    dono = (await prisma.user.create({ data: { email: workspace_id + '.dono@example.test', nome: 'Dono fictício', password: 'dummy' } })).id
    membro = (await prisma.user.create({ data: { email: workspace_id + '.membro@example.test', nome: 'Membro fictício', password: 'dummy' } })).id
    await prisma.workspace_membro.createMany({ data: [{ workspace_id, user_id: dono, role: 'OWNER' }, { workspace_id, user_id: membro, role: 'MEMBRO' }] })
    await prisma.produto_catalogo.createMany({ data: [
      { id: kit, workspace_id, nome: 'Kit fictício' },
      { id: componente, workspace_id, nome: 'Componente fictício' },
      { id: c2, workspace_id, nome: 'Componente 2 fictício' },
      { id: inativo, workspace_id, nome: 'Inativo fictício', ativo: false },
      { id: externo, workspace_id: outro, nome: 'Outra empresa fictícia' },
    ] })
    h.ctx.workspaceId = workspace_id
    h.ctx.user.id = dono
  })
  afterAll(async () => { await prisma.$disconnect() })

  it('salva componentes e substitui quantidade, sem criar movimentos ou lotes', async () => {
    expect(await salvarKitItem(inicial, form(kit, componente))).toMatchObject({ ok: true })
    expect(await salvarKitItem(inicial, form(kit, c2, '5'))).toMatchObject({ ok: true })
    expect(await salvarKitItem(inicial, form(kit, componente, '3'))).toMatchObject({ ok: true })
    expect((await prisma.est_kit_item.findMany({ where: { workspace_id, kit_id: kit } }))
      .map(x => [x.componente_id, x.quantidade])).toEqual(expect.arrayContaining([[componente, 3], [c2, 5]]))
    expect(await prisma.est_kit_item.count({ where: { workspace_id } })).toBe(2)
    expect(await prisma.est_movimento.count({ where: { workspace_id } })).toBe(0)
    expect(await prisma.est_lote.count({ where: { workspace_id } })).toBe(0)
  })

  it('impede aninhamento nos dois sentidos, SKU inativo e componente de outro espaço', async () => {
    for (const [p, c] of [[kit, externo], [externo, componente], [kit, inativo], [componente, c2], [c2, kit], [kit, kit]]) {
      expect(await salvarKitItem(inicial, form(p, c))).toMatchObject({ ok: false })
    }
    await expect(prisma.est_kit_item.create({ data: { workspace_id, kit_id: kit, componente_id: externo, quantidade: 1 } }))
      .rejects.toMatchObject({ code: 'P2003' })
  })

  it('impede edição por membro e retira a composição sem apagar o SKU', async () => {
    h.ctx.user.id = membro
    expect(await salvarKitItem(inicial, form(kit, componente, '9'))).toMatchObject({ ok: false })
    expect(await removerKitItem(inicial, form(kit, componente))).toMatchObject({ ok: false })
    h.ctx.user.id = dono
    expect(await removerKitItem(inicial, form(kit, componente))).toMatchObject({ ok: true })
    expect(await removerKitItem(inicial, form(kit, componente))).toMatchObject({ ok: false })
    expect(await prisma.produto_catalogo.findUnique({ where: { id: componente } })).not.toBeNull()
    expect(await prisma.est_kit_item.count({ where: { workspace_id } })).toBe(1)
  })
})
