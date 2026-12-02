import { describe, expect, it } from 'vitest'
import { estadoPrivacidade } from '../src/lib/central/privacidade'

describe('Central · modo privacidade', () => {
  it('não considera a tela normal antes de ler a preferência do navegador', () => {
    expect(estadoPrivacidade(null)).toBe('carregando')
  })
  it('distingue a apresentação protegida da visão normal', () => {
    expect(estadoPrivacidade(true)).toBe('privado')
    expect(estadoPrivacidade(false)).toBe('normal')
  })
})
