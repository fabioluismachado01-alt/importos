import { describe, it, expect } from 'vitest'
import { criarStateML, validarStateML, urlDoApp, VALIDADE_STATE_MS } from '../src/lib/ml-oauth-state'

const SEG = 'segredo-de-teste-com-mais-de-32-caracteres'
const T0 = 1_800_000_000_000
const base = { workspaceId: 'ws_1', nonce: 'n1', emitidoEm: T0 }

describe('state do OAuth ML (S-08)', () => {
  it('aceita o state assinado, recente e com o nonce da sessão', () => {
    const s = criarStateML(base, SEG)
    expect(validarStateML(s, SEG, 'n1', T0 + 1000)).toEqual(base)
  })
  it('recusa state no formato antigo (só base64, sem assinatura)', () => {
    const antigo = Buffer.from(JSON.stringify({ workspaceId: 'ws_1', ts: T0 })).toString('base64url')
    expect(validarStateML(antigo, SEG, 'n1', T0)).toBeNull()
  })
  it('recusa workspace trocado, assinatura de outro segredo, nonce diferente e expirado', () => {
    const s = criarStateML(base, SEG)
    const [, sig] = s.split('.')
    const forjado = Buffer.from(JSON.stringify({ w: 'ws_outro', n: 'n1', t: T0 })).toString('base64url') + '.' + sig
    expect(validarStateML(forjado, SEG, 'n1', T0)).toBeNull()
    expect(validarStateML(criarStateML(base, 'outro-segredo-com-mais-de-32-caracteres!!'), SEG, 'n1', T0)).toBeNull()
    expect(validarStateML(s, SEG, 'n2', T0)).toBeNull()
    expect(validarStateML(s, SEG, undefined, T0)).toBeNull()
    expect(validarStateML(s, SEG, 'n1', T0 + VALIDADE_STATE_MS + 1)).toBeNull()
    expect(validarStateML('', SEG, 'n1', T0)).toBeNull()
    expect(validarStateML('a.b.c', SEG, 'n1', T0)).toBeNull()
  })
  it('em produção usa só NEXT_PUBLIC_APP_URL; sem ela é erro (nunca o Host)', () => {
    expect(urlDoApp('https://app.exemplo.com/', 'https://x.vercel.app', 'production')).toBe('https://app.exemplo.com')
    expect(() => urlDoApp(undefined, 'https://forjado.com', 'production')).toThrow(/NEXT_PUBLIC_APP_URL/)
    expect(() => urlDoApp('', 'https://forjado.com', 'production')).toThrow()
    expect(() => urlDoApp('javascript:alert(1)', 'https://forjado.com', 'production')).toThrow()
  })
  it('fora de produção, sem a variável, usa a origem da requisição', () => {
    expect(urlDoApp(undefined, 'http://localhost:3001/', 'development')).toBe('http://localhost:3001')
    expect(urlDoApp('javascript:alert(1)', 'http://localhost:3001', 'test')).toBe('http://localhost:3001')
  })

})
