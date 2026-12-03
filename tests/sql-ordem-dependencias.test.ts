// Ordem dos arquivos de prisma/sql: toda FK precisa de uma chave (PK/UNIQUE) criada no
// mesmo arquivo ou num arquivo anterior (ordem de nome, que é a ordem de aplicação).
// Guarda o achado do Revisor: a conciliação OFX referenciava UNIQUE (id, workspace_id) de
// fin_parcela criado só no arquivo seguinte. O ensaio completo em Postgres local fica em
// scripts/central/ensaio-sql-local.sh.
import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { codigoSql, separarComandos } from './helpers/sql-aditivo'

const DIR = join(__dirname, '..', 'prisma', 'sql')
const cols = (s: string) => s.split(',').map(c => c.trim().replace(/"/g, '').toLowerCase()).join(',')

export function dependenciasForaDeOrdem(arquivos: Array<[string, string]>) {
  const chaves = new Map<string, Set<string>>()
  const criadas = new Set<string>()
  const add = (t: string, c: string) => { if (!chaves.has(t)) chaves.set(t, new Set()); chaves.get(t)!.add(c) }
  const problemas: string[] = []
  for (const [nome, sql] of arquivos) {
    const fks: Array<[string, string]> = []
    for (const bruto of separarComandos(codigoSql(sql))) {
      const cmd = bruto.replace(/\s+/g, ' ').trim()
      const tabela = /^CREATE TABLE (?:IF NOT EXISTS )?"?(\w+)"?/i.exec(cmd)?.[1]?.toLowerCase()
      if (tabela) {
        criadas.add(tabela)
        const pk = /(\w+) \w+(?:\(\d+\))? PRIMARY KEY/i.exec(cmd)
        if (pk) add(tabela, pk[1].toLowerCase())
        for (const m of cmd.matchAll(/PRIMARY KEY \(([^)]+)\)/gi)) add(tabela, cols(m[1]))
        for (const m of cmd.matchAll(/(?<!FOREIGN KEY )UNIQUE \(([^)]+)\)/gi)) add(tabela, cols(m[1]))
      }
      for (const m of cmd.matchAll(/ALTER TABLE "?(\w+)"? ADD CONSTRAINT \w+ (?:UNIQUE|PRIMARY KEY) \(([^)]+)\)/gi)) add(m[1].toLowerCase(), cols(m[2]))
      for (const m of cmd.matchAll(/CREATE UNIQUE INDEX (?:IF NOT EXISTS )?\w+ ON "?(\w+)"? \(([^)]+)\)/gi)) add(m[1].toLowerCase(), cols(m[2]))
      for (const m of cmd.matchAll(/REFERENCES "?(\w+)"? ?\(([^)]+)\)/gi)) fks.push([m[1].toLowerCase(), cols(m[2])])
    }
    // FKs são conferidas ao fim do arquivo: dentro do mesmo arquivo a ordem dos comandos é a do Postgres.
    for (const [t, c] of fks) {
      if (!criadas.has(t)) { if (c !== 'id' && !chaves.get(t)?.has(c)) problemas.push(`${nome}: FK para ${t}(${c}) em tabela antiga sem chave conhecida`); continue }
      if (!chaves.get(t)?.has(c)) problemas.push(`${nome}: FK para ${t}(${c}) sem UNIQUE/PK criado antes`)
    }
  }
  return problemas
}

describe('prisma/sql: dependências respeitam a ordem de aplicação', () => {
  it('nenhuma FK depende de chave criada em arquivo posterior', () => {
    const arquivos = readdirSync(DIR).filter(n => n.endsWith('.sql')).sort()
      .map(n => [n, readFileSync(join(DIR, n), 'utf8')] as [string, string])
    expect(dependenciasForaDeOrdem(arquivos)).toEqual([])
  })
  it('reconhece índice único criado antes para uma chave composta em tabela existente', () => {
    const a: [string, string] = ['1_indice.sql', 'CREATE UNIQUE INDEX IF NOT EXISTS produto_catalogo_id_workspace_id_key ON produto_catalogo (id, workspace_id);']
    const b: [string, string] = ['2_filha.sql', 'CREATE TABLE est_kit_item (p text, w text, FOREIGN KEY (p, w) REFERENCES produto_catalogo(id, workspace_id));']
    expect(dependenciasForaDeOrdem([a, b])).toEqual([])
    expect(dependenciasForaDeOrdem([b, a])).toHaveLength(1)
  })
  it('acusa o caso do Revisor (UNIQUE criado no arquivo seguinte)', () => {
    const a: [string, string] = ['1_a.sql', 'BEGIN; CREATE TABLE IF NOT EXISTS fin_p (id text PRIMARY KEY, workspace_id text NOT NULL); COMMIT;']
    const b: [string, string] = ['2_b.sql', 'BEGIN; CREATE TABLE IF NOT EXISTS fin_c (id text PRIMARY KEY, p text, w text, FOREIGN KEY (p, w) REFERENCES fin_p(id, workspace_id)); COMMIT;']
    const c: [string, string] = ['3_c.sql', `BEGIN; DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'k') THEN ALTER TABLE fin_p ADD CONSTRAINT k UNIQUE (id, workspace_id); END IF; END $$; COMMIT;`]
    expect(dependenciasForaDeOrdem([a, b, c])).toEqual(['2_b.sql: FK para fin_p(id,workspace_id) sem UNIQUE/PK criado antes'])
    expect(dependenciasForaDeOrdem([a, c, b])).toEqual([])
  })
})
