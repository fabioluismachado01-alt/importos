import { describe, expect, it } from 'vitest'
import { dadosCriarSkuAlias, orientarSkuAlias } from '../src/lib/central/est-sku-alias'
import { resumoPlanoVendas } from '../src/lib/central/vendas-estoque'

const ausente = { canal: 'SHOPEE', sku: 'Promo-A', resultado: 'BLOQUEADA', detalhe: 'Não encontrado', skuBloqueio: 'AUSENTE' as const, skuSugerido: undefined }
const ref = { canal: 'SHOPEE', alias: 'Promo-A', skuInterno: 'CATALOGO-A' }

describe('apelidos de SKU por canal na prévia CSV', () => {
  it('mantém comparação exata de caixa do SKU e ignora escopo enviado pelo formulário', () => {
    expect(dadosCriarSkuAlias.parse({ canal: 'SHOPEE', alias: ' Promo-A ', skuInterno: ' CATALOGO-a ', workspace_id: 'outro' }))
      .toEqual({ canal: 'SHOPEE', alias: 'Promo-A', skuInterno: 'CATALOGO-a' })
    expect(dadosCriarSkuAlias.safeParse({ ...ref, canal: 'OUTRO' }).success).toBe(false)
    expect(dadosCriarSkuAlias.safeParse({ ...ref, alias: 'Promo\nA' }).success).toBe(false)
  })
  it('sugere só no canal e alias exatos e jamais aprova a baixa', () => {
    const outroCanal = { ...ausente, canal: 'AMAZON' }
    const outraCaixa = { ...ausente, sku: 'PROMO-A' }
    const linhas = orientarSkuAlias([ausente, outroCanal, outraCaixa], [ref])
    expect(linhas[0]).toMatchObject({ skuSugerido: 'CATALOGO-A', resultado: 'BLOQUEADA' })
    expect(linhas[0].detalhe).toMatch(/corrija o SKU/i)
    expect(linhas[1]).toBe(outroCanal)
    expect(linhas[2]).toBe(outraCaixa)
    expect(resumoPlanoVendas(linhas).confirmavel).toBe(false)
  })
  it('não altera SKU primário, SKU primário duplicado, Full ou registro prévio', () => {
    const linhas = ['APTA', 'BLOQUEADA', 'FULL', 'JÁ REGISTRADA'].map(resultado => ({ ...ausente, resultado, skuBloqueio: undefined }))
    expect(orientarSkuAlias(linhas, [ref])).toEqual(linhas)
  })
  it('permanece bloqueado com aliases ambíguos', () => {
    const linhas = orientarSkuAlias([ausente], [ref, { ...ref, skuInterno: 'CATALOGO-B' }])
    expect(linhas[0]).toMatchObject({ resultado: 'BLOQUEADA', skuSugerido: undefined })
    expect(linhas[0].detalhe).toMatch(/ambíguo/)
  })
})
