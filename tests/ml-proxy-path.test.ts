import { describe, it, expect } from 'vitest'
import { caminhoMLPermitido } from '../src/lib/ml-proxy-path'

describe('caminhoMLPermitido', () => {
  it('aceita catálogo e preços públicos', () => {
    expect(caminhoMLPermitido('/items/MLB123456')).toBe('/items/MLB123456')
    expect(caminhoMLPermitido('/items?ids=MLB1,MLB2')).toBe('/items?ids=MLB1,MLB2')
    expect(caminhoMLPermitido('/sites/MLB/listing_prices?price=50')).toBe('/sites/MLB/listing_prices?price=50')
    expect(caminhoMLPermitido('/sites/MLB/search?q=pote')).toBe('/sites/MLB/search?q=pote')
    expect(caminhoMLPermitido('/products/MLB19567')).toBe('/products/MLB19567')
  })
  it('bloqueia dados privados e desvios de caminho', () => {
    for (const p of [
      '/users/me', '/users/123/orders', '/orders/search', '/questions/search', '/my/received_questions', '/users/../orders/search',
      '/items/../orders/search', '/items/%2e%2e/orders/search', '%2Fusers%2Fme',
      '//evil.com/x', '/items\\..\\orders', 'https://evil.com/items', '', null,
    ]) {
      expect(caminhoMLPermitido(p as string | null)).toBeNull()
    }
  })
  it('preserva a query codificada e aceita frete e categorias públicos', () => {
    expect(caminhoMLPermitido('/sites/MLB/search?q=a%26b')).toBe('/sites/MLB/search?q=a%26b')
    expect(caminhoMLPermitido('/items/%252e%252e/orders')).toBeNull()
    expect(caminhoMLPermitido('/users/123/shipping_options/free?item_price=50')).toBe('/users/123/shipping_options/free?item_price=50')
    expect(caminhoMLPermitido('/categories/MLB1234')).toBe('/categories/MLB1234')
    expect(caminhoMLPermitido('/items/MLB1/variations')).toBe('/items/MLB1/variations')
  })
})
