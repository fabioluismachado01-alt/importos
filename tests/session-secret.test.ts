import { describe, it, expect } from 'vitest'
import { resolverSessionSecret } from '../src/lib/session-secret'

const forte = 'x'.repeat(40)

describe('S-04: resolverSessionSecret', () => {
  it('usa a variável quando definida', () => {
    expect(resolverSessionSecret({ SESSION_SECRET: forte, NODE_ENV: 'production' })).toBe(forte)
  })
  it('recusa segredo curto', () => {
    expect(() => resolverSessionSecret({ SESSION_SECRET: 'curto', NODE_ENV: 'development' })).toThrow()
  })
  it('em produção sem a variável dá erro (não usa o valor do repositório)', () => {
    expect(() => resolverSessionSecret({ NODE_ENV: 'production' })).toThrow(/SESSION_SECRET/)
  })
  it('no next build e em desenvolvimento cai no valor de dev', () => {
    expect(resolverSessionSecret({ NODE_ENV: 'production', NEXT_PHASE: 'phase-production-build' })).toHaveLength(42)
    expect(resolverSessionSecret({ NODE_ENV: 'development' }).length).toBeGreaterThanOrEqual(32)
    expect(resolverSessionSecret({ NODE_ENV: 'test' }).length).toBeGreaterThanOrEqual(32)
  })
})
