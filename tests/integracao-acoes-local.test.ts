// Server actions da Central contra o Postgres LOCAL do ensaio (scripts/central/ensaio-sql-local.sh).
// Sessão e revalidatePath são simulados; o banco é real e descartável. Sem ENSAIO_DB_URL local: pulado.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { randomUUID } from 'node:crypto'

const h = vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { hostLocal } = require('../scripts/central/so-banco-local.cjs') as { hostLocal: (u: string) => boolean }
  const url = process.env.ENSAIO_DB_URL ?? ''
  return { url, ativo: Boolean(url) && hostLocal(url), ctx: { workspaceId: '', user: { id: '' } } }
})
vi.mock('@/lib/prisma', async () => {
  const { PrismaClient } = await import('@prisma/client')
  return { prisma: new PrismaClient({ datasourceUrl: h.url || 'postgresql://ninguem@localhost:1/x' }) }
})
vi.mock('@/lib/auth', () => ({ getAuthContext: async () => h.ctx }))
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }))

import { prisma } from '@/lib/prisma'
import { liquidarParcelaCentral } from '@/actions/central-contas'
import { transferirCaixaCentral } from '@/actions/central-caixa'
import { confirmarConciliacaoOfx } from '@/actions/central-ofx'
import { estornarMovimentoCaixa, estornarMovimentoEstoque, estornarTransferenciaCaixa } from '@/actions/central-estornos'
import { registrarMovimentoEstoque } from '@/actions/central-estoque'
import { dateSql } from '@/lib/central/contas'

const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f }
const vazio = { ok: false, mensagem: '' }
const B = BigInt

describe.skipIf(!h.ativo)('Central · actions no banco local de ensaio', () => {
  const s = randomUUID().slice(0, 8)
  const ws = 'wsa-' + s
  let caixa = '', caixa2 = '', produto = ''
  async function novaParcela(tipo: 'PAGAR' | 'RECEBER', centavos: number, venc: string) {
    const c = await prisma.fin_conta.create({ data: {
      workspace_id: ws, chave: randomUUID(), tipo, descricao: tipo + ' ' + centavos, emissao: dateSql('2026-11-01'),
      parcelas: { create: [{ numero: 1, vencimento: dateSql(venc), valor_centavos: B(centavos) }] },
    }, include: { parcelas: true } })
    return c.parcelas[0].id
  }
  const saldo = async (id: string) => {
    const c = await prisma.fin_caixa.findUniqueOrThrow({ where: { id } })
    const [m, e, sa] = await Promise.all([
      prisma.fin_movimento_caixa.aggregate({ where: { conta_id: id }, _sum: { centavos: true } }),
      prisma.fin_transferencia.aggregate({ where: { destino_id: id }, _sum: { centavos: true } }),
      prisma.fin_transferencia.aggregate({ where: { origem_id: id }, _sum: { centavos: true } }),
    ])
    return c.inicial_centavos + (m._sum.centavos ?? B(0)) + (e._sum.centavos ?? B(0)) - (sa._sum.centavos ?? B(0))
  }

  beforeAll(async () => {
    await prisma.workspace.create({ data: { id: ws, nome: 'Ensaio actions', slug: ws } })
    h.ctx.workspaceId = ws
    h.ctx.user.id = 'user-' + s
    caixa = (await prisma.fin_caixa.create({ data: { workspace_id: ws, nome: 'Inter', banco: 'INTER', tipo: 'CORRENTE', aberta_em: dateSql('2026-11-01'), inicial_centavos: B(10000) } })).id
    caixa2 = (await prisma.fin_caixa.create({ data: { workspace_id: ws, nome: 'Bradesco', banco: 'BRADESCO', tipo: 'CORRENTE', aberta_em: dateSql('2026-11-01'), inicial_centavos: B(0) } })).id
    produto = (await prisma.produto_catalogo.create({ data: { workspace_id: ws, nome: 'Produto ações', sku_interno: 'SKU-A-' + s } })).id
  })
  afterAll(async () => { await prisma.$disconnect() })

  it('baixa com data informada, saldo negativo só avisa, estorno reabre e permite nova baixa', async () => {
    const p = await novaParcela('PAGAR', 15000, '2026-11-28')
    const r1 = await liquidarParcelaCentral(vazio, form({ parcela: p, conta_bancaria: caixa, data: '2026-11-29' }))
    expect(r1).toMatchObject({ ok: true })
    expect(r1.aviso).toMatch(/Inter ficou negativo em R\$ 50,00/)
    const mov = await prisma.fin_movimento_caixa.findFirstOrThrow({ where: { parcela_id: p } })
    expect(mov.data.toISOString().slice(0, 10)).toBe('2026-11-29')
    expect(await saldo(caixa)).toBe(B(-5000))
    expect(await liquidarParcelaCentral(vazio, form({ parcela: p, conta_bancaria: caixa, data: '2026-11-29' }))).toMatchObject({ ok: false })
    expect(await liquidarParcelaCentral(vazio, form({ parcela: p, data: '2026-12-31' }))).toMatchObject({ ok: false, mensagem: expect.stringMatching(/futura/) })

    const e = await estornarMovimentoCaixa(vazio, form({ id: mov.id, motivo: 'conta errada', data: '2026-11-30' }))
    expect(e).toMatchObject({ ok: true })
    expect((await prisma.fin_parcela.findUniqueOrThrow({ where: { id: p } })).liquidada_em).toBeNull()
    expect(await saldo(caixa)).toBe(B(10000))
    expect(await estornarMovimentoCaixa(vazio, form({ id: mov.id, motivo: 'de novo' }))).toMatchObject({ ok: true, mensagem: expect.stringMatching(/já estava/) })
    const estorno = await prisma.fin_movimento_caixa.findFirstOrThrow({ where: { estorno_de_id: mov.id } })
    expect(await estornarMovimentoCaixa(vazio, form({ id: estorno.id, motivo: 'estornar estorno' }))).toMatchObject({ ok: false })

    expect(await liquidarParcelaCentral(vazio, form({ parcela: p, conta_bancaria: caixa2, data: '2026-11-30' }))).toMatchObject({ ok: true })
    const nova = await prisma.fin_movimento_caixa.findFirstOrThrow({ where: { parcela_id: p, conta_id: caixa2 } })
    expect(nova.chave).toBe('baixa:' + p + ':2')
    expect(await prisma.fin_movimento_caixa.count({ where: { parcela_id: p } })).toBe(3) // baixa, estorno, nova baixa
  })

  it('OFX: tolerância, VALOR DIFERENTE aprovado com desconto, conta e arquivo; estorno libera a linha', async () => {
    const p = await novaParcela('RECEBER', 20000, '2026-11-25')
    const base = { conta_id: caixa, parcela_id: p, fitid: 'F-' + s, data: '2026-11-28', centavos: '19000', arquivo_sha256: 'b'.repeat(64), arquivo_nome: 'nov.ofx', arquivo_linhas: '3', ofx_bankid: '077', ofx_acctid: '1234-5' }
    expect(await confirmarConciliacaoOfx(vazio, form(base))).toMatchObject({ ok: false, mensagem: expect.stringMatching(/VALOR DIFERENTE/) })
    expect(await confirmarConciliacaoOfx(vazio, form({ ...base, tolerancia: '2', aprovar_diferenca: '1' }))).toMatchObject({ ok: false, mensagem: expect.stringMatching(/tolerância de 2/) })
    expect(await confirmarConciliacaoOfx(vazio, form({ ...base, aprovar_diferenca: '1' }))).toMatchObject({ ok: true })
    const mov = await prisma.fin_movimento_caixa.findFirstOrThrow({ where: { parcela_id: p } })
    expect(mov).toMatchObject({ centavos: B(19000), desconto_centavos: B(1000), juros_centavos: B(0), tipo: 'RECEBIMENTO' })
    const cx = await prisma.fin_caixa.findUniqueOrThrow({ where: { id: caixa } })
    expect(cx.conta_final).toBe('2345')
    expect(cx.ofx_conta_hash).toMatch(/^[a-f0-9]{64}$/)
    expect(await prisma.fin_ofx_arquivo.count({ where: { workspace_id: ws } })).toBe(1)

    // outra conta no OFX: aviso, não bloqueio
    const p2 = await novaParcela('RECEBER', 500, '2026-11-28')
    const r2 = await confirmarConciliacaoOfx(vazio, form({ ...base, parcela_id: p2, fitid: 'G-' + s, centavos: '500', ofx_acctid: '9999-9' }))
    expect(r2).toMatchObject({ ok: true })
    expect(r2.aviso).toMatch(/outra conta \(final 9999/)
    expect(await prisma.fin_ofx_arquivo.count({ where: { workspace_id: ws } })).toBe(1) // mesmo sha256 = mesmo arquivo

    // estorno da baixa: parcela reabre e o FITID pode ser vinculado de novo
    expect(await estornarMovimentoCaixa(vazio, form({ id: mov.id, motivo: 'parcela errada' }))).toMatchObject({ ok: true })
    const vinc = await prisma.fin_conciliacao_ofx.findFirstOrThrow({ where: { parcela_id: p } })
    expect(vinc.fitid_ativo).toBeNull()
    expect(await confirmarConciliacaoOfx(vazio, form({ ...base, aprovar_diferenca: '1' }))).toMatchObject({ ok: true })
    expect(await prisma.fin_conciliacao_ofx.count({ where: { workspace_id: ws, fitid: 'F-' + s } })).toBe(2)
  })

  it('transferência com data informada e estorno pela transferência inversa', async () => {
    const r = await transferirCaixaCentral(vazio, form({ chave: randomUUID(), origem_id: caixa2, destino_id: caixa, valor: '300,00', descricao: 'teste', data: '2026-11-30' }))
    expect(r).toMatchObject({ ok: true })
    expect(r.aviso).toMatch(/Bradesco ficou negativo/)
    const t = await prisma.fin_transferencia.findFirstOrThrow({ where: { workspace_id: ws, estorno_de_id: null, descricao: 'teste' } })
    expect(t.data.toISOString().slice(0, 10)).toBe('2026-11-30')
    const antes = await saldo(caixa2)
    expect(await estornarTransferenciaCaixa(vazio, form({ id: t.id, motivo: 'valor errado' }))).toMatchObject({ ok: true })
    expect(await saldo(caixa2)).toBe(antes + B(30000))
    expect(await estornarTransferenciaCaixa(vazio, form({ id: t.id, motivo: 'de novo' }))).toMatchObject({ ok: true, mensagem: expect.stringMatching(/já estava/) })
  })

  it('estoque: estorno de saída devolve ao lote; entrada consumida não estorna; saldo inicial relançado após estorno', async () => {
    const mov = (o: Record<string, string>) => registrarMovimentoEstoque(vazio, form({ chave: randomUUID(), produto_id: produto, observacao: 'teste', ...o }))
    expect(await mov({ tipo: 'SALDO_INICIAL', quantidade: '10', custo: '2,00', data: '2026-11-30' })).toMatchObject({ ok: true })
    expect(await mov({ tipo: 'SAIDA', quantidade: '4', data: '2026-12-01' })).toMatchObject({ ok: true })
    const lote = await prisma.est_lote.findFirstOrThrow({ where: { produto_id: produto } })
    expect(lote.saldo).toBe(6)
    const saidaId = (await prisma.est_movimento.findFirstOrThrow({ where: { produto_id: produto, tipo: 'SAIDA' } })).id
    const inicialId = (await prisma.est_movimento.findFirstOrThrow({ where: { produto_id: produto, tipo: 'SALDO_INICIAL' } })).id
    expect(await estornarMovimentoEstoque(vazio, form({ id: inicialId, motivo: 'custo errado' }))).toMatchObject({ ok: false, mensagem: expect.stringMatching(/Já saíram 4 un/) })
    expect(await estornarMovimentoEstoque(vazio, form({ id: saidaId, motivo: 'venda cancelada', data: '2026-11-30' }))).toMatchObject({ ok: false, mensagem: expect.stringMatching(/anterior/) })
    expect(await estornarMovimentoEstoque(vazio, form({ id: saidaId, motivo: 'venda cancelada' }))).toMatchObject({ ok: true })
    expect((await prisma.est_lote.findUniqueOrThrow({ where: { id: lote.id } })).saldo).toBe(10)
    expect(await estornarMovimentoEstoque(vazio, form({ id: inicialId, motivo: 'custo errado' }))).toMatchObject({ ok: true })
    expect((await prisma.est_lote.findUniqueOrThrow({ where: { id: lote.id } })).saldo).toBe(0)
    expect(await mov({ tipo: 'SALDO_INICIAL', quantidade: '10', custo: '2,50', data: '2026-11-30' })).toMatchObject({ ok: true })
    expect(await prisma.est_movimento.count({ where: { produto_id: produto } })).toBe(5)
  })
})
