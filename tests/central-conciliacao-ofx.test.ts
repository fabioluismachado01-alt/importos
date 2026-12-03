import { describe, expect, it } from 'vitest'
import { ajusteDaDiferenca, lerTolerancia, sugerirConciliacaoOfx } from '../src/lib/central/conciliar-ofx'
const linha = { fitId: 'ABC', data: '2026-12-02', centavos: -12345, descricao: 'PIX fornecedor' }
const conta = { id: 'a', data: '2026-12-02', centavos: -12345, descricao: 'Fornecedor' }

describe('Prévia da conciliação OFX', () => {
  it('sugere par único por valor e direção dentro de ±5 dias (padrão)', () => {
    expect(sugerirConciliacaoOfx([linha], [conta])[0]).toMatchObject({ estado: 'SUGERIDA', sugestao: conta, dias: 0 })
    expect(sugerirConciliacaoOfx([linha], [{ ...conta, data: '2026-11-27' }])[0]).toMatchObject({ estado: 'SUGERIDA', dias: 5 })
    expect(sugerirConciliacaoOfx([linha], [{ ...conta, data: '2026-11-26' }])[0].estado).toBe('SEM LANÇAMENTO')
    expect(sugerirConciliacaoOfx([linha], [{ ...conta, centavos: 12345 }])[0].estado).toBe('SEM LANÇAMENTO')
  })
  it('tolerância configurável', () => {
    expect(sugerirConciliacaoOfx([linha], [{ ...conta, data: '2026-12-03' }], { toleranciaDias: 0 })[0].estado).toBe('SEM LANÇAMENTO')
    expect(sugerirConciliacaoOfx([linha], [{ ...conta, data: '2026-11-20' }], { toleranciaDias: 12 })[0].estado).toBe('SUGERIDA')
    expect(lerTolerancia(null)).toBe(5)
    expect(lerTolerancia('10')).toBe(10)
    expect(() => lerTolerancia('31')).toThrow()
    expect(() => lerTolerancia('-1')).toThrow()
  })
  it('valor diferente vira pendência VALOR DIFERENTE com juros ou desconto', () => {
    const juros = sugerirConciliacaoOfx([{ ...linha, centavos: -12845 }], [conta])[0]
    expect(juros).toMatchObject({ estado: 'VALOR DIFERENTE', sugestao: conta, ajuste: { juros: 500, desconto: 0 } })
    const desconto = sugerirConciliacaoOfx([{ ...linha, centavos: -12000 }], [conta])[0]
    expect(desconto).toMatchObject({ estado: 'VALOR DIFERENTE', ajuste: { juros: 0, desconto: 345 } })
    // recebimento a menos (taxa/desconto concedido) também é desconto
    expect(ajusteDaDiferenca(9000, 10000)).toEqual({ juros: 0, desconto: 1000 })
    // acima de 10% da parcela: não sugere
    expect(sugerirConciliacaoOfx([{ ...linha, centavos: -20000 }], [conta])[0].estado).toBe('SEM LANÇAMENTO')
  })
  it('prefere o valor exato e a data mais próxima; empate vai para conferir', () => {
    const perto = { ...conta, id: 'b', data: '2026-12-01' }
    const longe = { ...conta, id: 'c', data: '2026-11-29' }
    expect(sugerirConciliacaoOfx([linha], [longe, perto])[0].sugestao?.id).toBe('b')
    expect(sugerirConciliacaoOfx([linha], [conta, { ...conta, id: 'b' }])[0].estado).toBe('CONFERIR')
    expect(sugerirConciliacaoOfx([linha], [{ ...conta, centavos: -12300 }, conta])[0]).toMatchObject({ estado: 'SUGERIDA', sugestao: conta })
  })
  it('não usa a mesma parcela para duas linhas', () => {
    expect(sugerirConciliacaoOfx([linha, { ...linha, fitId: 'DEF' }], [conta]).map(r => r.estado)).toEqual(['CONFERIR', 'CONFERIR'])
  })
})
