// Integração com Postgres LOCAL descartável, depois do ensaio dos SQL:
//   ENSAIO_DB_URL=postgresql://...@localhost/descartavel scripts/central/ensaio-sql-local.sh
//   ENSAIO_DB_URL=... npx vitest run tests/integracao-banco-local.test.ts
// Sem ENSAIO_DB_URL (CI, máquina sem banco) os testes são pulados. Host remoto é recusado.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { PrismaClient, type Prisma } from '@prisma/client'
import { randomUUID } from 'node:crypto'
import { dateSql } from '../src/lib/central/contas'
import { gravarMovimentoEstoqueTx } from '../src/lib/central/estoque-server'
import { gravarPlanoVendas, planejarVendas } from '../src/lib/central/vendas-estoque-server'
import type { VendaEstoque } from '../src/lib/central/vendas-estoque'
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { hostLocal } = require('../scripts/central/so-banco-local.cjs') as { hostLocal: (u: string) => boolean }

const URL_ENSAIO = process.env.ENSAIO_DB_URL ?? ''
const ativo = Boolean(URL_ENSAIO) && hostLocal(URL_ENSAIO)

describe.skipIf(!ativo)('Central · banco local de ensaio', () => {
  const db = new PrismaClient({ datasourceUrl: URL_ENSAIO })
  const sufixo = randomUUID().slice(0, 8)
  const ws = 'ws-' + sufixo
  const userId = 'user-' + sufixo
  let produtoId = ''
  const tx = <T,>(fn: (t: Prisma.TransactionClient) => Promise<T>) => db.$transaction(fn, { isolationLevel: 'Serializable' })
  const mov = (tipo: 'ENTRADA' | 'SAIDA' | 'INVENTARIO' | 'SALDO_INICIAL', quantidade: number, custo: number | null = null) =>
    ({ chave: randomUUID(), tipo, quantidade, custoUn: custo === null ? null : BigInt(custo), observacao: 'teste' })

  beforeAll(async () => {
    await db.workspace.create({ data: { id: ws, nome: 'Ensaio', slug: ws } })
    produtoId = (await db.produto_catalogo.create({ data: { workspace_id: ws, nome: 'Produto ensaio', sku_interno: 'SKU-' + sufixo } })).id
  })
  afterAll(async () => { await db.$disconnect() })

  it('SALDO_INICIAL retroativo permite baixar venda do mês corrente pela data da venda', async () => {
    const escopo = (dia: string) => ({ workspaceId: ws, produtoId, userId, data: dateSql(dia) })
    const venda: VendaEstoque = { canal: 'MERCADO_LIVRE', pedido: 'P-' + sufixo, item: '1', sku: 'SKU-' + sufixo, quantidade: 2, data: '2026-12-01', logistica: 'PROPRIO', status: 'PAGO', apta: true }
    // sem saldo até 01/12: bloqueada
    const antes = await tx(t => planejarVendas(t, ws, [venda]))
    expect(antes[0].linha.resultado).toBe('BLOQUEADA')
    // saldo inicial em 30/11 (lançado hoje, com data informada)
    await tx(t => gravarMovimentoEstoqueTx(t, escopo('2026-11-30'), mov('SALDO_INICIAL', 5, 100000), 'a1'))
    await expect(tx(t => gravarMovimentoEstoqueTx(t, escopo('2026-11-30'), mov('SALDO_INICIAL', 1, 100000), 'a2'))).rejects.toThrow(/já tem saldo inicial/)
    const plano = await tx(t => planejarVendas(t, ws, [venda]))
    expect(plano[0].linha.resultado).toBe('APTA')
    expect(await tx(t => gravarPlanoVendas(t, ws, userId, plano))).toEqual({ gravadas: 1, bloqueadas: [] })
    const saida = await db.est_movimento.findFirst({ where: { workspace_id: ws, tipo: 'SAIDA' } })
    expect(saida?.data.toISOString().slice(0, 10)).toBe('2026-12-01')
    expect(saida?.variacao).toBe(-2)
  })

  it('linha com SKU bloqueado não trava o arquivo: grava as aptas e lista as bloqueadas', async () => {
    const base: VendaEstoque = { canal: 'SHOPEE', pedido: 'Q-' + sufixo, item: '1', sku: 'SKU-' + sufixo, quantidade: 1, data: '2026-12-02', logistica: 'PROPRIO', status: 'PAGO', apta: true }
    const vendas = [base, { ...base, item: '2', sku: 'NAO-EXISTE' }, { ...base, item: '3', quantidade: 999 }]
    const plano = await tx(t => planejarVendas(t, ws, vendas))
    expect(plano.map(p => p.linha.resultado)).toEqual(['APTA', 'BLOQUEADA', 'BLOQUEADA'])
    const r = await tx(t => gravarPlanoVendas(t, ws, userId, plano))
    expect(r.gravadas).toBe(1)
    expect(r.bloqueadas.map(b => b.item)).toEqual(['2', '3'])
    expect(await db.est_movimento.count({ where: { workspace_id: ws, tipo: 'SAIDA' } })).toBe(2)
  })
})
