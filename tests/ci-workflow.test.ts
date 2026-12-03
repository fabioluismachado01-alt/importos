// B-02: o CI não pode depender de segredo nem apontar para banco real.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ci = readFileSync(join(__dirname, '..', '.github', 'workflows', 'ci.yml'), 'utf8')

describe('workflow de CI (B-02)', () => {
  it('roda npm ci, tsc, vitest e next build', () => {
    for (const passo of ['npm ci', 'npx tsc --noEmit', 'npx vitest run', 'npx next build']) expect(ci).toContain(passo)
  })
  it('não usa segredos e o banco é fictício', () => {
    expect(ci).not.toMatch(/secrets\./)
    for (const linha of ci.split('\n').filter((l) => /(DATABASE_URL|DIRECT_URL):/.test(l))) {
      expect(linha).toMatch(/@127\.0\.0\.1:5999\/ci$/)
    }
  })
})
