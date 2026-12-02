// B-04: confere os arquivos de prisma/sql contra a regra "só aditivo" (ARQUITETURA 4.1).
import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { problemasDestrutivos, problemasSqlNovo, codigoSql } from './helpers/sql-aditivo'

const DIR = join(__dirname, '..', 'prisma', 'sql')

// Arquivos anteriores à Central (29/10/2026). Já aplicados em produção; só se exige
// que não tenham comando destrutivo. Esta lista não cresce.
const LEGADOS = new Set([
  '2026-10-29_etapa1_liquidacao.sql',
  '2026-10-29_etapa1_logistica_custo.sql',
  '2026-10-29_etapa1_posvenda.sql',
  '2026-10-29_etapa2_ads_item.sql',
  '2026-10-29_etapa2_ads_ml.sql',
  '2026-10-29_rls_tabelas_publicas.sql',
])

// Leitura recursiva: subpastas de prisma/sql também são conferidas (caminho relativo).
function listar(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? listar(p) : n.endsWith('.sql') ? [relative(DIR, p)] : []
  })
}
const arquivos = listar(DIR).sort()
const nomeBase = (f: string) => f.split(/[\\/]/).pop()!

describe('prisma/sql só aditivo (B-04)', () => {
  it('arquivos legados não têm comando destrutivo', () => {
    for (const f of arquivos.filter((a) => LEGADOS.has(a))) {
      expect(problemasDestrutivos(readFileSync(join(DIR, f), 'utf8')), f).toEqual([])
    }
  })
  it('todo arquivo novo segue as regras completas', () => {
    for (const f of arquivos.filter((a) => !LEGADOS.has(a))) {
      expect(problemasSqlNovo(nomeBase(f), readFileSync(join(DIR, f), 'utf8')), f).toEqual([])
    }
  })
})

describe('o próprio verificador', () => {
  const bom = `-- exemplo
BEGIN;
CREATE TABLE IF NOT EXISTS fin_conta (id text PRIMARY KEY, workspace_id text NOT NULL);
CREATE INDEX IF NOT EXISTS fin_conta_ws_idx ON fin_conta (workspace_id);
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fin_conta_ws_fkey') THEN
    ALTER TABLE fin_conta ADD CONSTRAINT fin_conta_ws_fkey FOREIGN KEY (workspace_id) REFERENCES workspace(id) ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
ALTER TABLE fin_conta ENABLE ROW LEVEL SECURITY;
COMMIT;`
  it('aceita um arquivo correto', () => {
    expect(problemasSqlNovo('2026-12-10_fase2_fin_conta.sql', bom)).toEqual([])
  })
  it('recusa os casos proibidos', () => {
    const casos: Array<[string, RegExp]> = [
      [bom.replace('COMMIT;', 'DROP TABLE lancamento;\nCOMMIT;'), /DROP/],
      [bom.replace('COMMIT;', 'ALTER TABLE ml_pedido ADD COLUMN x text;\nCOMMIT;'), /tabela existente: ml_pedido/],
      [bom.replace('COMMIT;', 'ALTER TABLE fin_conta ALTER COLUMN id TYPE int;\nCOMMIT;'), /ALTER COLUMN/],
      [bom.replace('COMMIT;', 'UPDATE lancamento SET valor = 0;\nCOMMIT;'), /UPDATE/],
      [bom.replace('COMMIT;', 'DELETE FROM fin_conta;\nCOMMIT;'), /DELETE/],
      [bom.replace('COMMIT;', 'TRUNCATE fin_conta;\nCOMMIT;'), /TRUNCATE/],
      [bom.replace('COMMIT;', 'ALTER TABLE fin_conta RENAME TO fin_x;\nCOMMIT;'), /RENAME/],
      [bom.replace('ALTER TABLE fin_conta ENABLE ROW LEVEL SECURITY;', ''), /sem RLS/],
      [bom.replace('CREATE TABLE IF NOT EXISTS', 'CREATE TABLE'), /sem IF NOT EXISTS/],
      [bom.replace('BEGIN;', ''), /BEGIN/],
      [bom.replace(/fin_conta/g, 'conta_nova'), /sem prefixo/],
    ]
    for (const [sql, esperado] of casos) {
      expect(problemasSqlNovo('2026-12-10_fase2_fin_conta.sql', sql).join(' | ')).toMatch(esperado)
    }
    expect(problemasSqlNovo('nova_tabela.sql', bom).join(' | ')).toMatch(/nome fora do padrão/)
  })
  it('recusa os casos do Revisor', () => {
    const casos: Array<[string, RegExp]> = [
      [bom.replace('COMMIT;', "SELECT '--'; DROP TABLE lancamento;\nCOMMIT;"), /DROP/],
      [bom.replace('COMMIT;', "DO $$ BEGIN EXECUTE 'DR' || 'OP TABLE lancamento'; END $$;\nCOMMIT;"), /EXECUTE/],
      [bom.replace('COMMIT;', "INSERT INTO lancamento (id) VALUES ('x');\nCOMMIT;"), /INSERT\/COPY em tabela existente: lancamento/],
      [bom.replace('COMMIT;', 'COPY public.ml_pedido FROM stdin;\nCOMMIT;'), /INSERT\/COPY em tabela existente: ml_pedido/],
      [bom.replace('COMMIT;', 'CREATE TRIGGER t AFTER INSERT ON lancamento FOR EACH ROW EXECUTE FUNCTION f();\nCOMMIT;'), /CREATE TRIGGER em tabela existente: lancamento/],
      [bom.replace('COMMIT;', 'CREATE POLICY p ON "public"."lancamento" USING (true);\nCOMMIT;'), /CREATE POLICY em tabela existente: lancamento/],
      [bom.replace('COMMIT;', 'CREATE RULE r AS ON SELECT TO lancamento DO INSTEAD NOTHING;\nCOMMIT;'), /RULE|lancamento/],
      [bom.replace('COMMIT;', 'GRANT ALL ON fin_conta TO anon;\nCOMMIT;'), /GRANT/],
      [bom.replace('COMMIT;', 'REVOKE ALL ON fin_conta FROM anon;\nCOMMIT;'), /REVOKE/],
      [bom.replace('COMMIT;', '/* DROP escondido */\nCOMMIT;'), /DROP/],
      [bom.replace('COMMIT;', "SELECT $x$ ' $x$; ALTER TABLE lancamento ADD COLUMN y text;\nCOMMIT;"), /tabela existente: lancamento/],
    ]
    for (const [sql, esperado] of casos) {
      expect(problemasSqlNovo('2026-12-10_fase2_fin_conta.sql', sql).join(' | '), sql).toMatch(esperado)
    }
  })
  it('INSERT em tabela nova é permitido (dados iniciais)', () => {
    expect(problemasSqlNovo('2026-12-10_fase2_fin_conta.sql', bom.replace('COMMIT;', "INSERT INTO fin_conta (id, workspace_id) VALUES ('a', 'b') ON CONFLICT DO NOTHING;\nCOMMIT;"))).toEqual([])
  })
  it('o tokenizador respeita aspas, $$ e comentários', () => {
    expect(codigoSql("SELECT '-- não é comentário'; -- é comentário\nSELECT 1")).toBe("SELECT '';  \nSELECT 1")
    expect(codigoSql('SELECT 1 /* a /* b */ c */ + 2')).toBe('SELECT 1   + 2')
    expect(codigoSql("DO $$ BEGIN PERFORM 'x'; END $$;")).toBe("DO   BEGIN PERFORM ''; END  ;")
    expect(codigoSql("SELECT 'it''s'")).toBe("SELECT ''")
  })
})
