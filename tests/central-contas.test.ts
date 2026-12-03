import { describe, expect, it } from 'vitest'
import { fmtCentavos, lerConta } from '../src/lib/central/contas'

function form(mudancas: Record<string, string> = {}) {
  const fd = new FormData()
  for (const [k, v] of Object.entries({
    chave: 'd899ac0d-126e-4e52-b241-71eca2ccdefc', tipo: 'PAGAR', descricao: ' Conta de teste ',
    emissao: '2026-11-30', valor: '1.234,56', prazos: '30 / 60 / 90', ...mudancas,
  })) fd.set(k, v)
  return fd
}

describe('Central · contas a pagar e receber', () => {
  it('lê o formato brasileiro e grava parcelas exatas de uma compra 30/60/90', () => {
    const conta = lerConta(form())
    expect(conta.descricao).toBe('Conta de teste')
    expect(conta.parcelas.map(p => p.valorCentavos)).toEqual([41152, 41152, 41152])
    expect(conta.parcelas.map(p => p.vencimento)).toEqual(['2026-12-30', '2027-01-29', '2027-02-28'])
  })
  it('mantém centavos no valor à vista e na distribuição', () => {
    expect(lerConta(form({ valor: '0,01', prazos: '0' })).parcelas[0].valorCentavos).toBe(1)
    expect(lerConta(form({ valor: '0,10', prazos: '1/2/3' })).parcelas.map(p => p.valorCentavos)).toEqual([4, 3, 3])
    expect(fmtCentavos(BigInt(123456))).toBe('R$ 1.234,56')
  })
  it('rejeita data inválida, formato ambíguo, parcela zero, prazo repetido e tipo inválido', () => {
    const invalidos: Record<string, string>[] = [{emissao:'2026-02-30'}, {valor:'12.34'}, {valor:'0,01'}, {prazos:'30/30'}, {tipo:'OUTRO'}]
    for (const ajustado of invalidos) {
      expect(() => lerConta(form(ajustado))).toThrow()
    }
  })
})
