// S-06: o service worker só pode guardar estáticos (nada de páginas ou JSON de API).
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const fonte = readFileSync(join(__dirname, '..', 'public', 'sw.js'), 'utf8')
// Carrega só a função ehEstatico do sw.js, sem executar os listeners.
const ehEstatico = new Function(`${fonte.match(/function ehEstatico[\s\S]*?\n}\n/)![0]}; return ehEstatico`)() as (u: URL) => boolean
const estrategia = new Function(`${fonte.match(/function estrategia[\s\S]*?\n}\n/)![0]}; return estrategia`)() as (u: URL) => string
const u = (p: string) => new URL(p, 'https://app.exemplo')

describe('service worker (S-06)', () => {
  it('guarda estáticos do build, ícones e fontes', () => {
    for (const p of ['/_next/static/chunks/app.js', '/_next/static/css/a.css', '/icon-192.png', '/brand/logo.svg', '/fonts/x.woff2']) {
      expect(ehEstatico(u(p))).toBe(true)
    }
  })
  it('não guarda páginas, API nem imagens otimizadas', () => {
    for (const p of ['/dashboard', '/login', '/faturamento/dre', '/api/ml/thumbnail?id=1', '/api/x.png', '/_next/image?url=a.png', '/_next/data/x.json']) {
      expect(ehEstatico(u(p))).toBe(false)
    }
  })
  it('cache primeiro só em /_next/static/; demais estáticos em stale-while-revalidate', () => {
    expect(estrategia(u('/_next/static/chunks/app.js'))).toBe('cache-primeiro')
    for (const p of ['/icon-192.png', '/brand/logo.svg', '/fonts/x.woff2', '/manifest-icon.png']) {
      expect(estrategia(u(p))).toBe('stale-while-revalidate')
    }
  })
  it('não pré-carrega páginas e trocou o nome do cache', () => {
    expect(fonte).not.toMatch(/'\/dashboard'/)
    expect(fonte).not.toMatch(/importos-v3/)
  })
})
