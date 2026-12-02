// Caminhos da API do Mercado Livre que o /api/ml-proxy pode consultar.
// Só dados públicos de catálogo, categoria, preço e frete. Nada de /users/me, /orders,
// /questions, /shipments ou dados de compradores.
const ALLOWED = new RegExp('^/(' + [
  'items',
  'items/MLB\\d+(/(description|pictures|variations|prices|sale_price|shipping_options))?',
  'sites/MLB/(search|listing_prices|categories|listing_types|domain_discovery/search)',
  'categories/MLB\\d+(/attributes)?',
  'products/search',
  'products/[A-Za-z0-9]+',
  'users/\\d+(/shipping_options/free)?',
].join('|') + ')$', 'i')

export function caminhoMLPermitido(raw: string | null): string | null {
  // raw já vem decodificado uma vez por searchParams.get — não decodificar de novo.
  if (!raw || raw.length > 500 || !raw.startsWith('/') || raw.startsWith('//')) return null
  if (/[\\\u0000-\u001f\u007f]/.test(raw)) return null
  let url: URL
  try { url = new URL(raw, 'https://api.mercadolibre.com') } catch { return null }
  if (url.origin !== 'https://api.mercadolibre.com') return null
  const p = url.pathname // já normalizado (.., %2e%2e resolvidos)
  if (p.includes('%') || !ALLOWED.test(p)) return null
  return p + url.search
}
