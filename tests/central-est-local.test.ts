import { describe, expect, it } from 'vitest'
import { dadosCriarLocalEstoque, dadosEstadoLocalEstoque, tiposLocalEstoque, tabelaLocalEstoqueAusente } from '../src/lib/central/est-local'

describe('cadastro de locais de estoque', () => {
  it('normaliza o código para impedir duplicação por caixa e preserva o nome', () => {
    expect(dadosCriarLocalEstoque.parse({ codigo: '  dep-sp_1 ', nome: ' Depósito São Paulo ', tipo: 'PROPRIO' }))
      .toEqual({ codigo: 'DEP-SP_1', nome: 'Depósito São Paulo', tipo: 'PROPRIO' })
  })
  it('aceita apenas as três categorias conhecidas e rejeita dados de código/nome inválidos', () => {
    const base = { codigo: 'FULL-ML', nome: 'Mercado Livre' }
    for (const tipo of tiposLocalEstoque) expect(dadosCriarLocalEstoque.safeParse({ ...base, tipo }).success).toBe(true)
    const tipo = 'FULL'
    for (const codigo of ['-FULL', 'FULL/ML', 'FULL__ML', 'ÁGUA', 'x'.repeat(33), '']) {
      expect(dadosCriarLocalEstoque.safeParse({ ...base, codigo, tipo }).success).toBe(false)
    }
    expect(dadosCriarLocalEstoque.safeParse({ ...base, tipo: 'SEM_LOCAL' }).success).toBe(false)
    expect(dadosCriarLocalEstoque.safeParse({ ...base, nome: 'Mercado\nLivre', tipo }).success).toBe(false)
  })
  it('não aceita coerção de estados nem fornece escopo de workspace vindo do formulário', () => {
    expect(dadosEstadoLocalEstoque.parse({ localId: 'local_1', ativo: 'false', workspace_id: 'externo' }))
      .toEqual({ localId: 'local_1', ativo: false })
    expect(dadosEstadoLocalEstoque.safeParse({ localId: 'local_1', ativo: '1' }).success).toBe(false)
    expect(dadosEstadoLocalEstoque.safeParse({ localId: '../local', ativo: 'true' }).success).toBe(false)
    expect(tabelaLocalEstoqueAusente({ code: 'P2021' })).toBe(true)
    expect(tabelaLocalEstoqueAusente({ code: 'P2002' })).toBe(false)
  })
})
