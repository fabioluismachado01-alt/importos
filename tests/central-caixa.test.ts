import { describe, expect, it } from 'vitest'
import { lerCentavosBanco, lerTransferencia, saldoBanco, validarAbertura } from '../src/lib/central/caixa'

describe('Central · contas bancárias e transferências', () => {
  it('preserva centavos, inclusive saldo inicial negativo em conta corrente', () => {
    expect(lerCentavosBanco('1.234,56')).toBe(BigInt(123456))
    expect(lerCentavosBanco('-0,07', true)).toBe(BigInt(-7))
    expect(() => lerCentavosBanco('-1,00')).toThrow()
    expect(() => lerCentavosBanco('1.23')).toThrow()
  })
  it('contabiliza a mesma transferência uma vez em cada lado sem mudar o total', () => {
    const a = saldoBanco(BigInt(100000), null, BigInt(12346))
    const b = saldoBanco(BigInt(0), BigInt(12346), null)
    expect([a, b, a + b]).toEqual([BigInt(87654), BigInt(12346), BigInt(100000)])
  })
  it('recusa mesma conta, valores zero e datas impossíveis ou futuras', () => {
    const fd = new FormData()
    for (const [k, v] of Object.entries({ chave:'d899ac0d-126e-4e52-b241-71eca2ccdefc', origem_id:'a', destino_id:'a', valor:'1,00', descricao:'' })) fd.set(k,v)
    expect(() => lerTransferencia(fd)).toThrow(/diferentes/)
    fd.set('destino_id','b')
    fd.set('valor','0')
    expect(() => lerTransferencia(fd)).toThrow(/maior que zero/)
    expect(() => validarAbertura('2026-02-30','2026-12-02')).toThrow()
    expect(() => validarAbertura('2026-12-03','2026-12-02')).toThrow()
  })
})
