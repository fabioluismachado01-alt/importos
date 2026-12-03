import { describe, expect, it } from 'vitest'
import { chaveBaixa, lerEstorno, movimentoCaixaEstorno, planoEstornoEstoque } from '../src/lib/central/estorno'

const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f }

describe('Estorno por lançamento inverso', () => {
  it('caixa: inverte o valor, mantém a parcela e liga ao original', () => {
    const m = movimentoCaixaEstorno({ id: 'm1', tipo: 'PAGAMENTO', centavos: BigInt(-4105), parcela_id: 'p1', descricao: 'Fornecedor' }, 'conta errada')
    expect(m).toMatchObject({ tipo: 'ESTORNO', centavos: BigInt(4105), parcela_id: 'p1', estorno_de_id: 'm1', chave: 'estorno:m1' })
    expect(m.descricao).toBe('Estorno · Fornecedor · conta errada')
    expect(() => movimentoCaixaEstorno({ id: 'e', tipo: 'ESTORNO', centavos: BigInt(1), parcela_id: null, descricao: '' }, 'x')).toThrow(/estorno não pode/)
  })
  it('nova baixa depois do estorno ganha chave própria', () => {
    expect(chaveBaixa('p1', 0)).toBe('baixa:p1')
    expect(chaveBaixa('p1', 1)).toBe('baixa:p1:2')
  })
  it('estoque: entrada só com lote intacto; saída devolve aos lotes', () => {
    expect(planoEstornoEstoque({ tipo: 'ENTRADA', variacao: 10 }, { inicial: 10, saldo: 10 }, [])).toEqual({ variacao: -10, devolver: [] })
    expect(() => planoEstornoEstoque({ tipo: 'ENTRADA', variacao: 10 }, { inicial: 10, saldo: 7 }, [])).toThrow(/Já saíram 3 un/)
    expect(planoEstornoEstoque({ tipo: 'SAIDA', variacao: -5 }, null, [{ lote_id: 'a', quantidade: 3 }, { lote_id: 'b', quantidade: 2 }]))
      .toEqual({ variacao: 5, devolver: [{ lote_id: 'a', quantidade: 3 }, { lote_id: 'b', quantidade: 2 }] })
    expect(() => planoEstornoEstoque({ tipo: 'SAIDA', variacao: -5 }, null, [{ lote_id: 'a', quantidade: 3 }])).toThrow(/não conferem/)
    expect(() => planoEstornoEstoque({ tipo: 'INVENTARIO', variacao: 0 }, null, [])).toThrow(/não alterou/)
    expect(() => planoEstornoEstoque({ tipo: 'ESTORNO', variacao: 5 }, null, [])).toThrow(/estorno não pode/)
  })
  it('exige motivo e data válida não futura', () => {
    expect(lerEstorno(form({ id: 'x', motivo: ' erro ' }), '2026-12-03')).toEqual({ id: 'x', motivo: 'erro', dia: '2026-12-03' })
    expect(() => lerEstorno(form({ id: 'x', motivo: 'a' }), '2026-12-03')).toThrow(/motivo/)
    expect(() => lerEstorno(form({ id: 'x', motivo: 'erro', data: '2026-12-04' }), '2026-12-03')).toThrow(/futura/)
  })
})
