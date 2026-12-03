import { describe, expect, it } from 'vitest'
import { conferirParcelaOfx, lerVinculoOfx } from '../src/lib/central/confirmar-ofx'

function linha(overrides: Record<string,string> = {}) {
  const form = new FormData()
  for (const [k,v] of Object.entries({conta_id:'a',parcela_id:'b',fitid:'0001',data:'2026-12-02',centavos:'-4105',...overrides})) form.set(k,v)
  return lerVinculoOfx(form,'2026-12-03')
}
const pagar = { vencimento: new Date('2026-12-02T00:00:00Z'), valor_centavos: BigInt(4105), tipo: 'PAGAR' }

describe('Vínculo confirmado de OFX', () => {
  it('revalida valor, sinal e data contra a parcela', () => {
    expect(conferirParcelaOfx(linha(), pagar)).toEqual({tipo:'PAGAMENTO',centavos:BigInt(-4105)})
    expect(() => conferirParcelaOfx(linha({centavos:'4105'}), pagar)).toThrow(/direção/)
    expect(() => conferirParcelaOfx(linha({centavos:'-4106'}), pagar)).toThrow(/valor/i)
    expect(() => conferirParcelaOfx(linha({data:'2026-12-03'}), pagar)).toThrow(/data/)
  })
  it('preserva o FITID e recusa datas futuras e valores não inteiros', () => {
    expect(linha().fitid).toBe('0001')
    expect(() => linha({data:'2026-12-04'})).toThrow()
    expect(() => linha({data:'2026-11-31'})).toThrow()
    expect(() => linha({centavos:'1.3'})).toThrow()
    expect(() => linha({fitid:' '})).toThrow()
  })
})
