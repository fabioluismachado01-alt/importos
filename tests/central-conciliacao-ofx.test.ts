import { describe, expect, it } from 'vitest'
import { sugerirConciliacaoOfx } from '../src/lib/central/conciliar-ofx'
const linha = { fitId: 'ABC', data: '2026-12-02', centavos: -12345, descricao: 'PIX fornecedor' }
const conta = { id: 'a', data: '2026-12-02', centavos: -12345, descricao: 'Fornecedor' }

describe('Prévia da conciliação OFX', () => {
  it('sugere um par único por dia, valor e direção', () => {
    expect(sugerirConciliacaoOfx([linha], [conta])[0]).toMatchObject({ estado: 'sugerida', sugestao: conta })
    expect(sugerirConciliacaoOfx([linha], [{ ...conta, centavos: 12345 }])[0].estado).toBe('sem-par')
    expect(sugerirConciliacaoOfx([linha], [{ ...conta, data: '2026-12-03' }])[0].estado).toBe('sem-par')
  })
  it('não escolhe entre parcelas nem entre movimentos repetidos', () => {
    expect(sugerirConciliacaoOfx([linha], [conta, { ...conta, id: 'b' }])[0].estado).toBe('conferir')
    expect(sugerirConciliacaoOfx([linha, { ...linha, fitId: 'DEF' }], [conta]).every(r => r.sugestao === null)).toBe(true)
  })
})
