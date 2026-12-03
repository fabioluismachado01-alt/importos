import { describe, expect, it } from 'vitest'
import { alocarSaidaPeps, parcelarConta, prazoBolsista, preverRepasse } from '../src/lib/central/operacao'

describe('Central · financeiro', () => {
  it('fecha a soma centavo a centavo e calcula 30/60/90 sem depender de fuso', () => {
    expect(parcelarConta(10000, '2026-11-30', [30, 60, 90])).toEqual([
      { numero: 1, vencimento: '2026-12-30', valorCentavos: 3334 },
      { numero: 2, vencimento: '2027-01-29', valorCentavos: 3333 },
      { numero: 3, vencimento: '2027-02-28', valorCentavos: 3333 },
    ])
  })
  it('rejeita data inexistente, valor fracionário e prazo fora de ordem', () => {
    expect(() => parcelarConta(100, '2026-02-30', [30])).toThrow()
    expect(() => parcelarConta(100.1, '2026-12-02', [30])).toThrow()
    expect(() => parcelarConta(100, '2026-12-02', [60, 30])).toThrow()
  })
  it('preserva eventual repasse líquido negativo', () => {
    expect(preverRepasse(10000, [1150, 900]).liquidoCentavos).toBe(7950)
    expect(preverRepasse(100, [125]).liquidoCentavos).toBe(-25)
    expect(() => preverRepasse(100, [-10])).toThrow()
  })
})

describe('Central · estoque', () => {
  const lotes = [
    { id: 'novo', entrada: '2026-12-01', disponivel: 5 },
    { id: 'antigo', entrada: '2026-11-01', disponivel: 3 },
  ]
  it('baixa o lote mais antigo primeiro sem mutar a entrada', () => {
    expect(alocarSaidaPeps(lotes, 4)).toEqual({ ok: true, baixas: [
      { loteId: 'antigo', quantidade: 3 }, { loteId: 'novo', quantidade: 1 },
    ] })
    expect(lotes[0].disponivel).toBe(5)
  })
  it('não gera baixa parcial quando o saldo não cobre a saída', () => {
    expect(alocarSaidaPeps(lotes, 10)).toEqual({ ok: false, falta: 2 })
  })
  it('rejeita lote duplicado e quantidade inválida', () => {
    expect(() => alocarSaidaPeps([lotes[0], lotes[0]], 1)).toThrow()
    expect(() => alocarSaidaPeps(lotes, -1)).toThrow()
  })
})

describe('Central · mentorias', () => {
  it('calcula a vigência de 45 dias pelo regime inclusivo e avisa 7 dias antes', () => {
    expect(prazoBolsista('2026-11-17')).toEqual({ encerramento: '2026-12-31', aviso: '2026-12-24' })
    expect(() => prazoBolsista('2026-02-29')).toThrow()
  })
})
