// S-07: quais caminhos passam pelo proxy (sessão) e quais são públicos.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ehRotaPublica, respostaSemSessao } from '../src/lib/rotas-publicas'
// Mesmo compilador de matcher que o Next usa no build (função interna, sem tipos públicos).
import * as staticInfo from 'next/dist/build/analysis/get-page-static-info'
const getMiddlewareMatchers = (staticInfo as unknown as {
  getMiddlewareMatchers: (m: string[], cfg: object) => Array<{ regexp: string }>
}).getMiddlewareMatchers

const fonteProxy = readFileSync(join(__dirname, '..', 'src', 'proxy.ts'), 'utf8')
const source = fonteProxy.match(/matcher:\s*\[\s*'([^']+)'/)![1].replace(/\\\\/g, '\\')
const [m] = getMiddlewareMatchers([source], {})
const re = new RegExp(m.regexp)
const passaPeloProxy = (p: string) => re.test(p)

describe('matcher do proxy (S-07)', () => {
  it('rotas do app e APIs passam pelo proxy, mesmo com ponto no caminho', () => {
    for (const p of ['/dashboard', '/faturamento/dre', '/api/ml-proxy', '/api/ml/thumbnail', '/api/x.png', '/api/export/pdf-mes', '/relatorio.pdf', '/a.json', '/api/seed-demo']) {
      expect(passaPeloProxy(p), p).toBe(true)
    }
  })
  it('estáticos ficam de fora', () => {
    for (const p of ['/_next/static/chunks/a.js', '/_next/image', '/favicon.ico', '/sw.js', '/manifest.json', '/brand/simbolo.svg', '/icon-192.png', '/templates/modelo-importacao.xlsx']) {
      expect(passaPeloProxy(p), p).toBe(false)
    }
  })
  it('proxy.ts não usa mais includes(".") nem libera /api/seed-demo', () => {
    expect(fonteProxy).not.toMatch(/includes\(['"]\.['"]\)/)
    expect(readFileSync(join(__dirname, '..', 'src', 'lib', 'rotas-publicas.ts'), 'utf8')).not.toMatch(/seed-demo|ml-proxy/)
  })
})

describe('ehRotaPublica', () => {
  it('libera só as rotas públicas exatas e seus subcaminhos', () => {
    for (const p of ['/', '/login', '/api/ping', '/api/cron/ml-sync', '/api/ml/callback']) expect(ehRotaPublica(p), p).toBe(true)
    for (const p of ['/loginx', '/api/pingx', '/api/ml-proxy', '/api/seed-demo', '/dashboard', '/api/ml/thumbnail']) expect(ehRotaPublica(p), p).toBe(false)
  })
})

describe('next.config (S-07)', () => {
  it('origens do túnel só em desenvolvimento', () => {
    const cfg = readFileSync(join(__dirname, '..', 'next.config.ts'), 'utf8')
    expect(cfg).toMatch(/emDesenvolvimento\s*\?/)
    expect(cfg).not.toMatch(/barrier-helicopter|prison-techniques/)
  })
})

describe('resposta sem sessão (Revisor 12)', () => {
  it('/api/* recebe 401 JSON; páginas vão para /login', () => {
    for (const p of ['/api/ml-proxy', '/api/export/pdf-mes', '/api']) expect(respostaSemSessao(p), p).toBe('json-401')
    for (const p of ['/dashboard', '/apix', '/faturamento/dre']) expect(respostaSemSessao(p), p).toBe('redirect-login')
  })
  it('o proxy usa a regra', () => {
    expect(fonteProxy).toMatch(/respostaSemSessao\(pathname\) === 'json-401'/)
    expect(fonteProxy).toMatch(/status: 401/)
  })
})
