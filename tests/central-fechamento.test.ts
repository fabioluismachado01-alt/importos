import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx'
import { ABAS_FECHAMENTO, competenciaFechamento, criarRascunhoAgilize } from '../src/lib/central/fechamento'

describe('Central · rascunho mensal para a contabilidade', () => {
  it('limita a competência ao mês UTC e rejeita mês impossível', () => {
    const c = competenciaFechamento('2026-12')
    expect(c?.inicio.toISOString()).toBe('2026-12-01T00:00:00.000Z')
    expect(c?.fim.toISOString()).toBe('2027-01-01T00:00:00.000Z')
    expect(competenciaFechamento('2026-13')).toBeNull()
  })
  it('gera as dez abas-base e não soma transferência como aumento do caixa total', () => {
    const contas = [{ id:'a',nome:'Bradesco fictício',banco:'BRADESCO',tipo:'CORRENTE' },{ id:'b',nome:'Inter fictício',banco:'INTER',tipo:'CORRENTE' }]
    const r = criarRascunhoAgilize('2026-12', contas, [
      { contaId:'a',data:'2026-12-02',centavos:BigInt(-12550),tipo:'Transferência interna',descricao:'=texto de teste' },
      { contaId:'b',data:'2026-12-02',centavos:BigInt(12550),tipo:'Transferência interna',descricao:'Transferência de teste' },
      { contaId:'b',data:'2026-12-03',centavos:BigInt(1500),tipo:'RECEBIMENTO',descricao:'Recebimento fictício' },
    ])
    const l = XLSX.read(XLSX.write(r, { type:'buffer', bookType:'xlsx' }), { type:'buffer' })
    expect(l.SheetNames.slice(0, 10)).toEqual([...ABAS_FECHAMENTO])
    expect(l.Sheets['Identificação'].A1.v).toContain('RASCUNHO')
    expect(l.Sheets['Resumo do Mês'].F4.v).toBe(15)
    expect(l.Sheets['Banco Bradesco'].C2.v).toBe('D')
    expect(l.Sheets['Banco Bradesco'].B2.f).toBeUndefined()
    expect(l.Sheets['Banco Bradesco'].B2.t).toBe('s')
    expect(l.Sheets['Cartão de Crédito'].A1.v).toContain('Pendente')
  })
})
