import { describe, expect, it } from 'vitest'
import { lerRepassesArquivo, MODELO_REPASSES } from '../src/lib/central/repasses-arquivo'

const [cab, primeira] = MODELO_REPASSES.split('\n')
const montar = (...rows: string[]) => [cab, ...rows].join('\n')
const n = BigInt

describe('Conferência de repasse por arquivo', () => {
  it('preserva zeros e separa a previsão dos pedidos sem recebido', () => {
    const r = lerRepassesArquivo('\uFEFF'+MODELO_REPASSES.replaceAll('\n','\r\n'))
    expect(r.pedidos.map(p=>[p.pedido,p.status])).toEqual([['000123','CONFERE'],['000124','DIVERGENTE'],['000125','PENDENTE']])
    expect(r.pedidos[1]).toMatchObject({bruto:n(20000),taxas:n(2000),estornos:n(2000),creditos:n(500),previsto:n(16500),recebido:n(16000),diferenca:n(-500)})
    expect(r.totais).toMatchObject({previstoComparavel:n(24800),recebidoInformado:n(24300),previstoPendente:n(4300),diferencaLiquida:n(-500),divergenciaAbsoluta:n(500)})
  })
  it('não compensa desvios opostos e distingue recebido zero de pendente', () => {
    const r = lerRepassesArquivo(montar(
      'SHOPEE;000123;0,00;0,00;0,00;1,00;0,00;0,00;0,00',
      'MAGALU;000123;2,00;0,00;0,00;0,00;1,00;0,00;0,00',
      'SHOPEE;000124;0,00;0,00;0,00;1,00;0,00;0,00;-1,00',
      'SHOPEE;000125;0,00;0,00;0,00;0,00;0,00;0,00;',
    ))
    expect(r.totais).toMatchObject({divergentes:2,conferem:1,pendentes:1,diferencaLiquida:n(0),divergenciaAbsoluta:n(200)})
    expect(r.pedidos[0].recebido).toBe(n(0))
    expect(r.pedidos[3].recebido).toBeNull()
  })
  it('exige um pedido consolidado por canal e permite mesmo código em outro canal', () => {
    expect(()=>lerRepassesArquivo(montar(primeira,primeira))).toThrow(/Pedido repetido.*linha 3/)
    expect(lerRepassesArquivo(montar(primeira,primeira.replace('SHOPEE','AMAZON'))).pedidos).toHaveLength(2)
  })
  it('rejeita formato de moeda impreciso, campos ausentes e valores fora do modelo', () => {
    for (const v of ['','-100,00','1.000,00','12.34','1,001','99e9','1\t00']) {
      expect(()=>lerRepassesArquivo(montar(primeira.replace('100,00',v)))).toThrow(/Valor inválido.*bruto.*linha 2/)
    }
    expect(()=>lerRepassesArquivo(MODELO_REPASSES.replace('bruto','brutão'))).toThrow(/cabeçalhos/)
    expect(()=>lerRepassesArquivo(montar(primeira.replace('SHOPEE','FAKE')))).toThrow(/canal/)
    expect(()=>lerRepassesArquivo(montar(primeira.split(';').slice(0,-1).join(';')))).toThrow(/CSV inválido/)
  })
  it('impõe tamanho e número máximo de pedidos antes da conferência', () => {
    expect(()=>lerRepassesArquivo('A'.repeat(100001))).toThrow(/100 KB/)
    expect(()=>lerRepassesArquivo(montar(...Array.from({length:501},(_,i)=>primeira.replace('000123',String(i)))))).toThrow(/1 a 500/)
  })
})
