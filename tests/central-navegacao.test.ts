import { existsSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { AREAS_CENTRAL, buscarDestinosCentral, destinoAtivo } from '../src/lib/central/navegacao'

describe('menu da Central', () => {
  it('mantém oito áreas e oferece link para toda página estática do app', () => {
    const app = join(process.cwd(), 'src/app/(app)')
    const hrefs = AREAS_CENTRAL.flatMap(a => a.destinos.map(d => d.href))
    expect(AREAS_CENTRAL).toHaveLength(8)
    expect(new Set(hrefs).size).toBe(hrefs.length)
    const pages = readdirSync(app, { recursive: true }).map(String)
      .filter(p => p.endsWith('/page.tsx') && !p.includes('['))
      .map(p => '/' + relative(app, join(app, p)).replace(/\/page\.tsx$/, ''))
    expect([...hrefs].sort()).toEqual(pages.sort())
    expect(hrefs.every(h => existsSync(join(app, h, 'page.tsx')))).toBe(true)
  })
  it('seleciona a rota mais específica e identifica páginas de faturamento mensal', () => {
    expect(destinoAtivo('/faturamento/cmv')?.areaId).toBe('estoque')
    expect(destinoAtivo('/faturamento/2026/12')?.areaId).toBe('financeiro')
    expect(destinoAtivo('/vendasonline')).toBeUndefined()
  })
  it('encontra páginas por sinônimos e sem acentos', () => {
    expect(buscarDestinosCentral('pdv').map(d => d.href)).toEqual(['/vendas/avulsas'])
    expect(buscarDestinosCentral('precificacao')[0]?.href).toBe('/ferramentas/precificacao')
  })
})
