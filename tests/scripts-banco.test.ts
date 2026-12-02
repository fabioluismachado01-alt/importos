// B-10: db:push e db:migrate só existem na versão :local, com trava de banco local.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createRequire } from 'node:module'

const raiz = join(__dirname, '..')
const pkg = JSON.parse(readFileSync(join(raiz, 'package.json'), 'utf8')) as { scripts: Record<string, string> }
const { verificar } = createRequire(import.meta.url)(join(raiz, 'scripts', 'central', 'so-banco-local.cjs')) as {
  verificar: (env: Record<string, string | undefined>) => string | null
}

describe('scripts de banco (B-10)', () => {
  it('não há db:push nem db:migrate sem :local', () => {
    expect(pkg.scripts['db:push']).toBeUndefined()
    expect(pkg.scripts['db:migrate']).toBeUndefined()
    for (const nome of Object.keys(pkg.scripts)) {
      if (/prisma (db push|migrate (dev|reset|deploy))/.test(pkg.scripts[nome])) {
        expect(nome, nome).toMatch(/:local$/)
        expect(pkg.scripts[nome]).toMatch(/^node scripts\/central\/so-banco-local\.cjs && /)
      }
    }
  })
  it('a trava aceita só banco local', () => {
    expect(verificar({ DATABASE_URL: 'postgresql://u:p@localhost:5432/dev', DIRECT_URL: 'postgresql://u:p@127.0.0.1:5432/dev' })).toBeNull()
    expect(verificar({ DATABASE_URL: 'postgresql://u:p@localhost:5432/dev', DIRECT_URL: 'postgresql://u:p@db.xyz.supabase.co:5432/postgres' })).toMatch(/DIRECT_URL/)
    expect(verificar({ DATABASE_URL: 'postgresql://u:p@aws-0-sa-east-1.pooler.supabase.com:6543/postgres' })).toMatch(/Recusado/)
    expect(verificar({})).toMatch(/Nenhuma/)
  })
})
