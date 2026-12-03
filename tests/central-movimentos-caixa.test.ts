import { describe, expect, it } from 'vitest'
import { lerRendimento, movimentoDeBaixa } from '../src/lib/central/movimentos-caixa'

describe('Central · movimentos bancários', () => {
  it('transforma baixas em entradas ou saídas em centavos', () => {
    expect(movimentoDeBaixa('PAGAR', BigInt(197))).toEqual({ tipo: 'PAGAMENTO', centavos: BigInt(-197) })
    expect(movimentoDeBaixa('RECEBER', BigInt(197))).toEqual({ tipo: 'RECEBIMENTO', centavos: BigInt(197) })
    expect(() => movimentoDeBaixa('PAGAR', BigInt(0))).toThrow()
  })
  it('lê rendimentos positivos em centavos', () => {
    const f = new FormData()
    for (const [k, v] of Object.entries({ chave:'d899ac0d-126e-4e52-b241-71eca2ccdefc', conta_id:'a', valor:'23,66', descricao:'' })) f.set(k,v)
    expect(lerRendimento(f)).toMatchObject({ centavos: BigInt(2366), descricao: 'Rendimento de investimento' })
    f.set('valor','0')
    expect(() => lerRendimento(f)).toThrow()
    f.set('valor','-0,50')
    expect(() => lerRendimento(f)).toThrow()
  })
})
