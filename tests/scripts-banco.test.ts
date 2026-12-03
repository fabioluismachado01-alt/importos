// B-10: db:push e db:migrate só existem na versão :local, com trava de banco local.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'

const raiz = join(__dirname, '..')
const pkg = JSON.parse(readFileSync(join(raiz, 'package.json'), 'utf8')) as { scripts: Record<string, string> }
const { verificar, verificarProjeto } = createRequire(import.meta.url)(join(raiz, 'scripts', 'central', 'so-banco-local.cjs')) as {
  verificar: (fontes: Record<string, Record<string, string | undefined>>) => string | null
  verificarProjeto: (raiz: string, ambiente: Record<string, string | undefined>) => string | null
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
  const LOCAL = 'postgresql://u:p@localhost:5432/dev'
  const REMOTA = 'postgresql://u:p@db.xyz.supabase.co:5432/postgres'
  it('a trava aceita só banco local', () => {
    expect(verificar({ ambiente: { DATABASE_URL: LOCAL, DIRECT_URL: 'postgresql://u:p@127.0.0.1:5432/dev' } })).toBeNull()
    expect(verificar({ ambiente: { DATABASE_URL: LOCAL, DIRECT_URL: REMOTA } })).toMatch(/DIRECT_URL \(ambiente\)/)
    expect(verificar({ ambiente: { DATABASE_URL: 'postgresql://u:p@aws-0-sa-east-1.pooler.supabase.com:6543/postgres' } })).toMatch(/Recusado/)
    expect(verificar({ ambiente: {}, '.env': {}, '.env.local': {} })).toMatch(/Nenhuma/)
  })
  it('recusa se QUALQUER fonte tiver URL remota, mesmo com outra local', () => {
    expect(verificar({ ambiente: { DATABASE_URL: LOCAL, DIRECT_URL: LOCAL }, '.env': { DIRECT_URL: REMOTA }, '.env.local': {} })).toMatch(/DIRECT_URL \(\.env\)/)
    expect(verificar({ ambiente: {}, '.env': { DATABASE_URL: LOCAL }, '.env.local': { DATABASE_URL: REMOTA } })).toMatch(/DATABASE_URL \(\.env\.local\)/)
    expect(verificar({ ambiente: { DATABASE_URL: REMOTA }, '.env': { DATABASE_URL: LOCAL }, '.env.local': { DATABASE_URL: LOCAL } })).toMatch(/\(ambiente\)/)
    expect(verificar({ ambiente: { DATABASE_URL: LOCAL }, '.env': { DATABASE_URL: LOCAL }, '.env.local': { DIRECT_URL: LOCAL } })).toBeNull()
  })


  it('confere o projeto inteiro: raiz/.env, .env.local, prisma/.env e qualquer .env* em prisma/', () => {
    const dir = mkdtempSync(join(tmpdir(), 'so-banco-local-'))
    try {
      mkdirSync(join(dir, 'prisma'))
      const amb = { DATABASE_URL: LOCAL, DIRECT_URL: LOCAL }
      expect(verificarProjeto(dir, amb)).toBeNull()
      writeFileSync(join(dir, '.env'), `DATABASE_URL=${LOCAL}\nDIRECT_URL="${REMOTA}"\n`)
      expect(verificarProjeto(dir, amb)).toMatch(/DIRECT_URL \(\.env\)/)
      writeFileSync(join(dir, '.env'), `DATABASE_URL=${LOCAL}\n`)
      expect(verificarProjeto(dir, amb)).toBeNull()
      writeFileSync(join(dir, 'prisma', '.env'), `DATABASE_URL=${LOCAL}\n`) // até local é recusado ali
      expect(verificarProjeto(dir, amb)).toMatch(/prisma\/\.env/)
      rmSync(join(dir, 'prisma', '.env'))
      writeFileSync(join(dir, 'prisma', '.env.production'), 'X=1\n')
      expect(verificarProjeto(dir, amb)).toMatch(/prisma\/\.env\.production/)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
