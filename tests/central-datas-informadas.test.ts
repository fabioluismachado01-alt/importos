import { afterEach, describe, expect, it, vi } from 'vitest'
import { hojeBrasilia, lerDataInformada } from '../src/lib/central/contas'
import { consumirNaData, type LoteSimulado } from '../src/lib/central/vendas-estoque'

describe('Datas informadas (baixa, transferência, rendimento, estoque)', () => {
  const hoje = '2026-12-03'
  it('vazio vira hoje; aceita data passada; recusa futura e impossível', () => {
    expect(lerDataInformada(null, hoje)).toBe(hoje)
    expect(lerDataInformada('  ', hoje)).toBe(hoje)
    expect(lerDataInformada('2026-11-28', hoje)).toBe('2026-11-28')
    expect(() => lerDataInformada('2026-12-04', hoje)).toThrow(/futura/)
    expect(() => lerDataInformada('2026-11-31', hoje)).toThrow(/válida/)
    expect(() => lerDataInformada('28/11/2026', hoje)).toThrow(/válida/)
    expect(() => lerDataInformada(new Blob(['x']) as unknown as File, hoje)).toThrow()
  })
  it('respeita a data mínima (abertura da conta)', () => {
    const min = { dia: '2026-11-30', motivo: 'Antes da abertura.' }
    expect(lerDataInformada('2026-11-30', hoje, min)).toBe('2026-11-30')
    expect(() => lerDataInformada('2026-11-29', hoje, min)).toThrow('Antes da abertura.')
  })
  describe('hoje em America/Sao_Paulo', () => {
    afterEach(() => { vi.useRealTimers() })
    it('às 23h de Brasília (02h UTC do dia seguinte) ainda é o mesmo dia', () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-12-04T02:00:00Z'))
      expect(hojeBrasilia()).toBe('2026-12-03')
    })
  })
})

describe('Baixa de venda pela data da venda', () => {
  const lotes = (): LoteSimulado[] => [
    { produto_id: 'p', data_entrada: '2026-11-01', saldo: 3 },
    { produto_id: 'p', data_entrada: '2026-12-02', saldo: 10 },
    { produto_id: 'q', data_entrada: '2026-11-01', saldo: 5 },
  ]
  it('só usa lotes que existiam na data da venda, em ordem PEPS', () => {
    const l = lotes()
    expect(consumirNaData(l, 'p', '2026-11-20', 4)).toBe(false) // só 3 até 20/11
    expect(l[0].saldo).toBe(3) // nada consumido na recusa
    expect(consumirNaData(l, 'p', '2026-11-20', 2)).toBe(true)
    expect(l.map(x => x.saldo)).toEqual([1, 10, 5])
    expect(consumirNaData(l, 'p', '2026-12-02', 4)).toBe(true)
    expect(l.map(x => x.saldo)).toEqual([0, 7, 5])
  })
  it('considera as linhas anteriores do mesmo arquivo', () => {
    const l = lotes()
    expect(consumirNaData(l, 'q', '2026-11-10', 5)).toBe(true)
    expect(consumirNaData(l, 'q', '2026-11-11', 1)).toBe(false)
  })
})
