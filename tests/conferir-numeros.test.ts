// B-09: parte pura do script de conferência (sem banco).
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { urlPermitida, conferirMes, receitasPorCanal, curvaABCComHash, cmvPorMes, hashEstavel, type MesGravado } from '../scripts/central/conferir-numeros-lib'
import { calcularGravacaoMes, montarConfigBase } from '../src/engines/recalculo-mes'

const D = new Date(2026, 9, 1)
const lanc = [
  { tipo: 'RECEITA', categoria: 'VENDA', canal: 'MERCADO_LIVRE', valor: 10000, data: D, descricao: '[ML] 80 pedidos' },
  { tipo: 'DESPESA_VARIAVEL', categoria: 'CUSTO_PRODUTOS', canal: null, valor: 4000, data: D, descricao: 'CMV' },
]
const cfgMes = { aliquota_simples: 0.06, meta_mes: 0, dias_no_mes: 31, dias_com_venda: 0, dlr_modo: 'PERCENTUAL', dlr_percentual_custom: null, dlr_valor_fixo: null, das_valor_real: null, das_status: 'PENDENTE' }

describe('conferir-numeros (B-09)', () => {
  it('recusa Supabase e URL ausente; aceita base local', () => {
    expect(urlPermitida(undefined).ok).toBe(false)
    expect(urlPermitida('postgresql://u:p@db.abcdefgh.supabase.co:5432/postgres').ok).toBe(false)
    expect(urlPermitida('postgresql://u:p@aws-0-sa-east-1.pooler.supabase.com:6543/postgres').ok).toBe(false)
    expect(urlPermitida('postgresql://u:p@localhost:5432/restaurada').ok).toBe(true)
  })

  it('mês gravado igual ao recalculado não tem diferença; valor alterado aparece', () => {
    const gravado = calcularGravacaoMes(lanc, cfgMes, montarConfigBase({ aliquota_simples: 6 }, null), 2026, 10)
    const fat = { id: 'f1', workspace_id: 'ws', ano: 2026, mes: 10, ...cfgMes, ...gravado } as unknown as MesGravado
    expect(conferirMes(fat, lanc, { aliquota_simples: 6 }, null)).toEqual([])
    const alterado = { ...fat, lucro_bruto: (gravado.lucro_bruto as number) + 1 } as MesGravado
    expect(conferirMes(alterado, lanc, { aliquota_simples: 6 }, null).map((d) => d.campo)).toEqual(['lucro_bruto'])
  })

  it('receitas por canal e CMV por mês são ordenados e arredondados', () => {
    expect(receitasPorCanal([
      { workspace_id: 'w', ano: 2026, mes: 10, canal: 'SHOPEE', valor: 1.005 },
      { workspace_id: 'w', ano: 2026, mes: 9, canal: null, valor: 2 },
      { workspace_id: 'w', ano: 2026, mes: 10, canal: 'SHOPEE', valor: 3 },
    ])).toEqual({ 'w|2026-09|SEM_CANAL': 2, 'w|2026-10|SHOPEE': 4.01 })
    expect(cmvPorMes([{ workspace_id: 'w', data_compra: new Date(2026, 9, 3), custo_produto: 5, quantidade: 2 }, { workspace_id: 'w', data_compra: new Date(2026, 9, 9), custo_produto: null, quantidade: 1 }]))
      .toEqual({ 'w|2026-10': 10 })
  })

  it('hash estável para a mesma entrada e diferente quando um número muda', () => {
    const p = (id: string, v: number) => ({ titulo: id, foto_url: null, sku: id, ml_item_id: id, quantidade: 1, valor_venda: v, tarifa: 1, frete_vendedor: 0, custo_produto: 2 })
    const a = curvaABCComHash([p('A', 10), p('B', 10), p('C', 5)], [])
    expect(curvaABCComHash([p('A', 10), p('B', 10), p('C', 5)], [])).toEqual(a)
    expect(curvaABCComHash([p('A', 10), p('B', 10), p('C', 5.01)], []).hash).not.toBe(a.hash)
    expect(hashEstavel({ x: 1 })).toHaveLength(64)
  })

  it('o script não tem comando de escrita e abre a conexão em modo só leitura', () => {
    const fonte = readFileSync(join(__dirname, '..', 'scripts', 'central', 'conferir-numeros.ts'), 'utf8')
      .replace(/\/\/[^\n]*/g, '') // ignora comentários
    expect(fonte).not.toMatch(/\b(INSERT|UPDATE|DELETE|TRUNCATE|DROP|ALTER|CREATE)\b/)
    expect(fonte).toMatch(/default_transaction_read_only=on/)
    expect(fonte).toMatch(/BEGIN READ ONLY/)
    expect(fonte).not.toMatch(/DATABASE_URL|DIRECT_URL/)
  })
})
