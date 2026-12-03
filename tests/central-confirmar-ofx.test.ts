import { describe, expect, it } from 'vitest'
import { conferirParcelaOfx, hashContaOfx, lerArquivoOfx, lerContaOfx, lerVinculoOfx } from '../src/lib/central/confirmar-ofx'

function linha(overrides: Record<string,string> = {}) {
  const form = new FormData()
  for (const [k,v] of Object.entries({conta_id:'a',parcela_id:'b',fitid:'0001',data:'2026-12-02',centavos:'-4105',...overrides})) form.set(k,v)
  return lerVinculoOfx(form,'2026-12-03')
}
const pagar = { vencimento: new Date('2026-12-02T00:00:00Z'), valor_centavos: BigInt(4105), tipo: 'PAGAR' }
const receber = { ...pagar, tipo: 'RECEBER' }
const z = BigInt(0)

describe('Vínculo confirmado de OFX', () => {
  it('revalida direção e tolerância de dias (padrão ±5)', () => {
    expect(conferirParcelaOfx(linha(), pagar)).toEqual({tipo:'PAGAMENTO',centavos:BigInt(-4105),juros_centavos:z,desconto_centavos:z})
    expect(() => conferirParcelaOfx(linha({centavos:'4105'}), pagar)).toThrow(/direção/)
    expect(conferirParcelaOfx(linha({data:'2026-11-27'}), pagar).tipo).toBe('PAGAMENTO')
    expect(() => conferirParcelaOfx(linha({data:'2026-11-26'}), pagar)).toThrow(/tolerância de 5/)
    expect(() => conferirParcelaOfx(linha({data:'2026-12-01',tolerancia:'0'}), pagar)).toThrow(/tolerância de 0/)
  })
  it('valor diferente só com aprovação, gravando juros ou desconto e o valor real do banco', () => {
    expect(() => conferirParcelaOfx(linha({centavos:'-4106'}), pagar)).toThrow(/VALOR DIFERENTE.*juros/)
    expect(conferirParcelaOfx(linha({centavos:'-4300',aprovar_diferenca:'1'}), pagar))
      .toEqual({tipo:'PAGAMENTO',centavos:BigInt(-4300),juros_centavos:BigInt(195),desconto_centavos:z})
    expect(conferirParcelaOfx(linha({centavos:'4000',aprovar_diferenca:'1'}), receber))
      .toEqual({tipo:'RECEBIMENTO',centavos:BigInt(4000),juros_centavos:z,desconto_centavos:BigInt(105)})
  })
  it('preserva o FITID e recusa datas futuras, valores não inteiros e tolerância inválida', () => {
    expect(linha().fitid).toBe('0001')
    expect(linha().toleranciaDias).toBe(5)
    expect(() => linha({data:'2026-12-04'})).toThrow()
    expect(() => linha({data:'2026-11-31'})).toThrow()
    expect(() => linha({centavos:'1.3'})).toThrow()
    expect(() => linha({fitid:' '})).toThrow()
    expect(() => linha({tolerancia:'99'})).toThrow()
  })
})

describe('Arquivo e conta do OFX', () => {
  const f = (o: Record<string, string>) => { const x = new FormData(); for (const [k, v] of Object.entries(o)) x.set(k, v); return x }
  it('dedupe do arquivo por sha256 (campos opcionais)', () => {
    expect(lerArquivoOfx(f({}))).toBeNull()
    expect(lerArquivoOfx(f({ arquivo_sha256: 'a'.repeat(64), arquivo_nome: ' extrato.ofx ', arquivo_linhas: '12' }))).toEqual({ sha256: 'a'.repeat(64), nome: 'extrato.ofx', linhas: 12 })
    expect(() => lerArquivoOfx(f({ arquivo_sha256: 'XYZ', arquivo_nome: 'a', arquivo_linhas: '1' }))).toThrow()
  })
  it('hash da conta não guarda o número e é estável à formatação', () => {
    const a = lerContaOfx(f({ ofx_bankid: '0077', ofx_acctid: '12345-6' }))!
    const b = lerContaOfx(f({ ofx_bankid: '77', ofx_acctid: '123456' }))!
    expect(hashContaOfx('ws1', a)).toBe(hashContaOfx('ws1', b))
    expect(hashContaOfx('ws1', a)).not.toBe(hashContaOfx('ws2', a))
    expect(hashContaOfx('ws1', a)).toMatch(/^[a-f0-9]{64}$/)
    expect(hashContaOfx('ws1', a)).not.toContain('123456')
    expect(lerContaOfx(f({}))).toBeNull()
    expect(() => lerContaOfx(f({ ofx_acctid: '<script>' }))).toThrow()
  })
})
