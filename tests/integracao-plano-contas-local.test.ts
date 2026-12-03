// Ações, isolamento do workspace e arquivo Excel de verdade em PostgreSQL descartável.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { randomUUID } from 'node:crypto'
import * as XLSX from 'xlsx'

const h = vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { hostLocal } = require('../scripts/central/so-banco-local.cjs') as { hostLocal: (u: string) => boolean }
  const url = process.env.ENSAIO_DB_URL ?? ''
  return { url, ativo: !!url && hostLocal(url), ctx: { workspaceId: '', user: { id: '' } } }
})
vi.mock('@/lib/prisma', async () => {
  const { PrismaClient } = await import('@prisma/client')
  return { prisma: new PrismaClient({ datasourceUrl: h.ativo ? h.url : 'postgresql://sem-acesso@localhost:1/x' }) }
})
vi.mock('@/lib/auth', () => ({ getAuthContext: async () => h.ctx }))
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }))
import { prisma } from '@/lib/prisma'
import { criarContaContabil, salvarClassificacaoCaixa } from '@/actions/central-plano-contas'
import { GET } from '@/app/api/financeiro/fechamento/route'

const vazio = { ok: false, mensagem: '' }
function form(dados: Record<string, string>) {
  const f = new FormData()
  for (const [chave, valor] of Object.entries(dados)) f.set(chave, valor)
  return f
}
const data = (d: string) => new Date(d + 'T00:00:00.000Z')

describe.skipIf(!h.ativo)('Plano de contas do financeiro com banco real e descarte local', () => {
  const tag = randomUUID().slice(0, 9)
  const workspace_id = 'plano-' + tag
  const outro = 'outro-' + tag
  let dono: string, membro: string, movimento: string, estorno: string, debito: string, credito: string, estrangeira: string

  beforeAll(async () => {
    for (const id of [workspace_id, outro]) await prisma.workspace.create({ data: { id, slug: id, nome: 'Empresa fictícia' } })
    dono = (await prisma.user.create({ data: { email: tag + '.owner@example.test', nome: 'Dono fictício', password: 'dummy' } })).id
    membro = (await prisma.user.create({ data: { email: tag + '.member@example.test', nome: 'Membro fictício', password: 'dummy' } })).id
    await prisma.workspace_membro.createMany({ data: [{ workspace_id, user_id: dono, role: 'OWNER' }, { workspace_id, user_id: membro, role: 'MEMBRO' }] })
    h.ctx.workspaceId = workspace_id
    h.ctx.user.id = dono
    const caixa = await prisma.fin_caixa.create({ data: { workspace_id, nome: 'Banco fictício', banco: 'INTER', tipo: 'CORRENTE', aberta_em: data('2026-01-01'), inicial_centavos: BigInt(0) } })
    const base = { workspace_id, conta_id: caixa.id, descricao: 'Teste sintético', registrado_por: dono }
    movimento = (await prisma.fin_movimento_caixa.create({ data: { ...base, chave: 'recebe', tipo: 'RENDIMENTO', data: data('2026-11-29'), centavos: BigInt(8750) } })).id
    estorno = (await prisma.fin_movimento_caixa.create({ data: { ...base, chave: 'reverte', tipo: 'ESTORNO', data: data('2026-12-01'), centavos: BigInt(-8750), estorno_de_id: movimento } })).id
    estrangeira = (await prisma.fin_plano_conta.create({ data: { workspace_id: outro, codigo: '3.1', nome: 'Outra empresa' } })).id
  })
  afterAll(async () => { await prisma.$disconnect() })

  it('cadastra os códigos informados e bloqueia duplicado, código inválido e membro sem permissão', async () => {
    expect(await criarContaContabil(vazio, form({ codigo: '1.01', nome: 'Banco' }))).toMatchObject({ ok: true })
    expect(await criarContaContabil(vazio, form({ codigo: '3.1', nome: 'Venda' }))).toMatchObject({ ok: true })
    expect(await criarContaContabil(vazio, form({ codigo: '1.01', nome: 'Duplicada' }))).toMatchObject({ ok: false })
    expect(await criarContaContabil(vazio, form({ codigo: '=1+1', nome: 'Inválida' }))).toMatchObject({ ok: false })
    h.ctx.user.id = membro
    expect(await criarContaContabil(vazio, form({ codigo: '1.02', nome: 'Não autorizado' }))).toMatchObject({ ok: false })
    h.ctx.user.id = dono
    const dados = await prisma.fin_plano_conta.findMany({ where: { workspace_id }, orderBy: { codigo: 'asc' } })
    expect(dados).toHaveLength(2)
    ;[debito, credito] = dados.map(x => x.id)
  })

  it('mantém saldo, rejeita conta alheia no servidor e banco, impede classificar estorno manualmente', async () => {
    const gravar = (m: string, d: string, c: string) => salvarClassificacaoCaixa(vazio, form({ movimentoId: m, debitoId: d, creditoId: c }))
    expect(await gravar(movimento, debito, estrangeira)).toMatchObject({ ok: false })
    expect(await gravar(movimento, debito, debito)).toMatchObject({ ok: false })
    expect(await gravar(estorno, debito, credito)).toMatchObject({ ok: false })
    await expect(prisma.fin_classificacao_caixa.create({
      data: { workspace_id, movimento_id: movimento, debito_id: debito, credito_id: estrangeira, classificado_por: dono },
    })).rejects.toMatchObject({ code: 'P2003' })
    h.ctx.user.id = membro
    expect(await gravar(movimento, debito, credito)).toMatchObject({ ok: false })
    h.ctx.user.id = dono
    expect(await gravar(movimento, debito, credito)).toMatchObject({ ok: true })
    expect(await gravar(movimento, debito, credito)).toMatchObject({ ok: true })
    expect(await prisma.fin_classificacao_caixa.count({ where: { workspace_id } })).toBe(1)
    const total = await prisma.fin_movimento_caixa.aggregate({ where: { workspace_id }, _sum: { centavos: true } })
    expect(total._sum.centavos).toBe(BigInt(0))
  })

  it('exporta o plano do espaço e inverte as contas do estorno no mês seguinte', async () => {
    const livro = async (mes: string) => {
      const r = await GET(new Request('http://localhost/api/financeiro/fechamento?mes=' + mes))
      expect(r.status).toBe(200)
      return XLSX.read(await r.arrayBuffer(), { type: 'array' }).Sheets
    }
    const nov = await livro('2026-11')
    const dez = await livro('2026-12')
    expect(nov['Banco Inter'].E2.v).toBe('1.01')
    expect(nov['Banco Inter'].F2.v).toBe('3.1')
    expect(dez['Banco Inter'].E2.v).toBe('3.1')
    expect(dez['Banco Inter'].F2.v).toBe('1.01')
    const plano = XLSX.utils.sheet_to_json(dez['Plano de Contas'], { header: 1 })
    expect(plano).toEqual([['Código', 'Descrição da conta', 'Situação'], ['1.01', 'Banco', 'Informado na Central'], ['3.1', 'Venda', 'Informado na Central']])
  })
})
