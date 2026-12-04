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

import { prisma } from '@/lib/prisma'
import { resumoSaldoLocal, dadosMovimentoLocal, somaEntradasFisicas } from '@/lib/central/est-movimento-local'
import { ajustarContagemLocal, salvarMovimentoLocal } from '@/actions/central-est-movimento-local'

it('distingue contagem zero de local não contado e só aceita unidades inteiras', () => {
  const s = resumoSaldoLocal(['a', 'b'], [{ id: 'a', total: 10 }, { id: 'b', total: 3 }], [{ id: 'a', total: 3 }])
  expect([...s]).toEqual([['a', 7], ['b', 3]])
  expect(resumoSaldoLocal(['a'], [], []).get('a')).toBe(0)
  expect(s.get('nunca-contado')).toBeUndefined()
  const base = { chave: randomUUID(), produto_id: 'sku', destino_id: 'dest', origem_id: null, referencia: 'teste' }
  expect(dadosMovimentoLocal.safeParse({ ...base, quantidade: '0' }).success).toBe(true)
  expect(dadosMovimentoLocal.safeParse({ ...base, quantidade: '1.1' }).success).toBe(false)
  expect(dadosMovimentoLocal.safeParse({ ...base, quantidade: '0', origem_id: 'orig' }).success).toBe(false)
})

describe.skipIf(!h.ativo)('Diário físico em PostgreSQL fictício', () => {
  const workspace_id = 'saldo-' + randomUUID()
  const outro = 'outro-' + randomUUID()
  const p = 'sku-' + randomUUID()
  const p2 = 'sku-' + randomUUID()
  let dono: string, membro: string, a: string, b: string, c: string, d: string, externo: string
  const submit = (destinoId: string, quantidade: string, origemId?: string, chave = randomUUID(), produtoId = p) => {
    const f = new FormData()
    for (const [k, v] of Object.entries({ destinoId, quantidade, origemId: origemId ?? '', chave, produtoId, referencia: 'Operação fictícia' })) f.set(k, v)
    return salvarMovimentoLocal({ ok: false, mensagem: '' }, f)
  }

  const ajustar = (destinoId: string, saldoAnterior: string, saldoContado: string, {
    chave = randomUUID(), produtoId = p, motivo = 'Divergência da contagem fictícia',
  } = {}) => {
    const f = new FormData()
    for (const [k, v] of Object.entries({ destinoId, saldoAnterior, saldoContado, chave, produtoId, motivo, referencia: 'INV-001' })) f.set(k, v)
    return ajustarContagemLocal({ ok: false, mensagem: '' }, f)
  }

  beforeAll(async () => {
    for (const id of [workspace_id, outro]) await prisma.workspace.create({ data: { id, slug: id, nome: 'Empresa sintética' } })
    const u = async (prefixo: string) => (await prisma.user.create({ data: { nome: prefixo, email: prefixo + workspace_id + '@example.test', password: 'dummy' } })).id
    dono = await u('dono')
    membro = await u('membro')
    await prisma.workspace_membro.createMany({ data: [{ user_id: dono, workspace_id, role: 'OWNER' }, { user_id: membro, workspace_id }] })
    await prisma.produto_catalogo.createMany({ data: [p, p2].map(id => ({ id, nome: 'Produto sintético', workspace_id })) })
    const local = async (codigo: string, ws = workspace_id, ativo = true) =>
      (await prisma.est_local.create({ data: { codigo, nome: 'Local ' + codigo, workspace_id: ws, tipo: 'PROPRIO', ativo } })).id
    a = await local('A')
    b = await local('B')
    c = await local('C')
    d = await local('D', workspace_id, false)
    externo = await local('X', outro)
    h.ctx.workspaceId = workspace_id
    h.ctx.user.id = dono
  })
  afterAll(async () => { await prisma.$disconnect() })

  it('impede ações não autorizadas, locais inativos ou alheios', async () => {
    h.ctx.user.id = membro
    expect(await submit(a, '10')).toMatchObject({ ok: false })
    h.ctx.user.id = dono
    expect(await submit(d, '10')).toMatchObject({ ok: false })
    expect(await submit(externo, '10')).toMatchObject({ ok: false })
    await expect(prisma.est_movimento_local.create({ data: {
      workspace_id, chave: randomUUID(), produto_id: p, destino_id: externo, quantidade: 2, registrado_por: dono,
    } })).rejects.toMatchObject({ code: 'P2003' })
  })

  it('não transfere antes das contagens; registra zero e reaproveita confirmação sem duplicar', async () => {
    const chave = randomUUID()
    expect(await submit(a, '10', undefined, chave)).toMatchObject({ ok: true })
    expect(await submit(a, '10', undefined, chave)).toMatchObject({ ok: true })
    expect(await submit(a, '11', undefined, chave)).toMatchObject({ ok: false })
    expect(await submit(a, '10')).toMatchObject({ ok: false })
    expect(await submit(b, '1', a)).toMatchObject({ ok: false })
    expect(await submit(b, '0')).toMatchObject({ ok: true })
    expect(await submit(c, '1', a)).toMatchObject({ ok: false })
    expect(await submit(b, '11', a)).toMatchObject({ ok: false })
    expect(await submit(b, '4', a)).toMatchObject({ ok: true })
    const diario = await prisma.est_movimento_local.findMany({ where: { workspace_id, produto_id: p } })
    expect(diario).toHaveLength(3)
    expect(diario.find(x => x.origem_id === a)).toMatchObject({ destino_id: b, quantidade: 4, registrado_por: dono })
    const soma = (local: string) => diario.reduce((n, m) => n + (m.destino_id === local ? m.quantidade : m.origem_id === local ? -m.quantidade : 0), 0)
    expect([soma(a), soma(b)]).toEqual([6, 4])
    expect(await prisma.est_movimento.count({ where: { workspace_id } })).toBe(0)
    expect(await prisma.est_lote.count({ where: { workspace_id } })).toBe(0)
  })

  it('impede abertura em duplicidade e saldo negativo em requisições simultâneas', async () => {
    const abrir = await Promise.all([submit(a, '10', undefined, randomUUID(), p2), submit(a, '10', undefined, randomUUID(), p2)])
    expect(abrir.filter(r => r.ok)).toHaveLength(1)
    expect(await submit(b, '0', undefined, randomUUID(), p2)).toMatchObject({ ok: true })
    const resultados = await Promise.all([submit(b, '7', a, randomUUID(), p2), submit(b, '7', a, randomUUID(), p2)])
    expect(resultados.filter(r => r.ok)).toHaveLength(1)
    expect(await prisma.est_movimento_local.count({ where: { workspace_id, produto_id: p2 } })).toBe(3)
  })
  it('aplica aumento e redução para zero com trilha e não registra diferença nula ou retry', async () => {
    const chave = randomUUID()
    expect(await ajustar(a, '6', '8', { chave })).toMatchObject({ ok: true })
    expect(await ajustar(a, '6', '8', { chave })).toMatchObject({ ok: true, mensagem: 'Esta recontagem já foi registrada.' })
    expect(await ajustar(a, '6', '9', { chave })).toMatchObject({ ok: false })
    expect(await ajustar(a, '6', '8')).toMatchObject({ ok: false, mensagem: expect.stringContaining('O saldo mudou') })
    expect(await ajustar(a, '8', '8')).toMatchObject({ ok: true, mensagem: expect.stringContaining('Nenhum ajuste') })
    expect(await ajustar(b, '4', '0')).toMatchObject({ ok: true })
    expect(await submit(b, '8', a)).toMatchObject({ ok: true })
    const entradas = await prisma.est_movimento_local.aggregate({
      where: { workspace_id, produto_id: p, destino_id: b }, _sum: { quantidade: true, saldo_antes: true, saldo_contado: true },
    })
    expect(somaEntradasFisicas(entradas._sum)).toBe(8)
    const ajustes = await prisma.est_movimento_local.findMany({ where: { workspace_id, produto_id: p, saldo_antes: { not: null } } })
    expect(ajustes).toHaveLength(2)
    expect(ajustes).toEqual(expect.arrayContaining([
      expect.objectContaining({ saldo_antes: 6, saldo_contado: 8, motivo_ajuste: 'Divergência da contagem fictícia', registrado_por: dono, referencia: 'INV-001' }),
      expect.objectContaining({ saldo_antes: 4, saldo_contado: 0 }),
    ]))
    expect(await prisma.est_movimento.count({ where: { workspace_id } })).toBe(0)
    expect(await prisma.est_lote.count({ where: { workspace_id } })).toBe(0)
  })

  it('exige justificativa, local já contado no espaço e perfil de dono', async () => {
    expect(await ajustar(a, '0', '1', { motivo: '  ' })).toMatchObject({ ok: false })
    expect(await ajustar(a, '0', '-1')).toMatchObject({ ok: false })
    expect(await ajustar(c, '0', '1')).toMatchObject({ ok: false, mensagem: expect.stringContaining('contagem inicial') })
    expect(await ajustar(externo, '0', '1')).toMatchObject({ ok: false })
    h.ctx.user.id = membro
    expect(await ajustar(a, '0', '1')).toMatchObject({ ok: false, mensagem: expect.stringContaining('dono') })
    h.ctx.user.id = dono
  })

  it('aceita só uma recontagem concorrente baseada no mesmo saldo', async () => {
    const envios = await Promise.all([ajustar(a, '3', '5', { produtoId: p2 }), ajustar(a, '3', '6', { produtoId: p2 })])
    expect(envios.filter(x => x.ok)).toHaveLength(1)
    expect(envios.find(x => !x.ok)?.mensagem).toMatch(/O saldo mudou/)
    expect(await prisma.est_movimento_local.count({ where: { workspace_id, produto_id: p2, saldo_antes: { not: null } } })).toBe(1)
  })

})
