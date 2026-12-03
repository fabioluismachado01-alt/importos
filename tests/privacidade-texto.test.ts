// Integração 5: "R$" dentro de frases também some no modo privacidade (nível 2+).
import { describe, it, expect } from 'vitest'
import { mascararReais, MASCARA_VALOR } from '../src/lib/privacidade'

describe('mascararReais', () => {
  it('troca todos os valores em R$ da frase e mantém o resto', () => {
    expect(mascararReais('Parcela de R$ 1.234,56. Juros/multa: R$ 0,60.'))
      .toBe(`Parcela de R$ ${MASCARA_VALOR}. Juros/multa: R$ ${MASCARA_VALOR}.`)
  })
  it('pega negativo e valor sem centavos', () => {
    expect(mascararReais('Saldo -R$ 10 hoje')).toBe(`Saldo R$ ${MASCARA_VALOR} hoje`)
    expect(mascararReais('R$ -5,00')).toBe(`R$ ${MASCARA_VALOR}`)
  })
  it('frase sem R$ fica igual', () => {
    expect(mascararReais('3 pedidos conferem')).toBe('3 pedidos conferem')
  })
})
