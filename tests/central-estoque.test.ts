import { describe, expect, it } from 'vitest'
import { calcularVariacaoEstoque, consumirLotesEmOrdem, custoEstoqueFmt, lerMovimentoEstoque } from '../src/lib/central/estoque'

describe('Central · estoque próprio e custo por lote', () => {
  it('preserva quatro casas no custo da importação', () => {
    const f = new FormData()
    for (const [k,v] of Object.entries({chave:'d899ac0d-126e-4e52-b241-71eca2ccdefc',produto_id:'p1',tipo:'ENTRADA',quantidade:'10',custo:'12,3456',observacao:'Compra fictícia'})) f.set(k,v)
    expect(lerMovimentoEstoque(f)).toMatchObject({quantidade:10,custoUn:BigInt(123456)})
    expect(custoEstoqueFmt(BigInt(123456))).toBe('R$ 12,3456')
    f.set('custo', '12,34567')
    expect(() => lerMovimentoEstoque(f)).toThrow()
  })
  it('trata contagem como saldo absoluto e recusa estoque negativo', () => {
    expect(calcularVariacaoEstoque('INVENTARIO',0,8)).toEqual({variacao:-8,saldoPosterior:0})
    expect(calcularVariacaoEstoque('INVENTARIO',8,8)).toEqual({variacao:0,saldoPosterior:8})
    expect(calcularVariacaoEstoque('INVENTARIO',12,8)).toEqual({variacao:4,saldoPosterior:12})
    expect(() => calcularVariacaoEstoque('SAIDA',9,8)).toThrow(/insuficiente/)
  })
  it('saldo inicial é entrada com custo obrigatório (abertura do estoque)', () => {
    const f = new FormData()
    for (const [k,v] of Object.entries({chave:'d899ac0d-126e-4e52-b241-71eca2ccdefc',produto_id:'p1',tipo:'SALDO_INICIAL',quantidade:'7',custo:'3,5',observacao:'Saldo Tiny 30/11'})) f.set(k,v)
    expect(lerMovimentoEstoque(f)).toMatchObject({tipo:'SALDO_INICIAL',quantidade:7,custoUn:BigInt(35000)})
    expect(calcularVariacaoEstoque('SALDO_INICIAL',7,2)).toEqual({variacao:7,saldoPosterior:9})
    f.set('quantidade','0')
    expect(() => lerMovimentoEstoque(f)).toThrow(/maior que zero/)
  })
  it('baixa o saldo mais antigo primeiro, usando o custo de cada lote', () => {
    const lotes=[{id:'antigo',saldo:5,custo_un_10000:BigInt(123456)},{id:'novo',saldo:5,custo_un_10000:BigInt(140000)}]
    expect(consumirLotesEmOrdem(lotes,7)).toEqual([{loteId:'antigo',quantidade:5,custoUnitario:BigInt(123456)},{loteId:'novo',quantidade:2,custoUnitario:BigInt(140000)}])
    expect(lotes[0].saldo).toBe(5)
    expect(() => consumirLotesEmOrdem(lotes,11)).toThrow(/insuficiente/)
  })
})
