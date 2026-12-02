// B-04: confere os arquivos de prisma/sql contra a regra "só aditivo" (ARQUITETURA 4.1).
import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { problemasDestrutivos, problemasSqlNovo, codigoSql, separarComandos } from './helpers/sql-aditivo'

const DIR = join(__dirname, '..', 'prisma', 'sql')

// LEGADOS: arquivos com data anterior à Fase 1A (29/10/2026), já aplicados em produção.
// Não passam pela lista do que é permitido; só se exige que não tenham comando
// destrutivo. Esta lista não cresce: todo arquivo novo segue a lista permitida.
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
  const NP = /não permitido/
  it('recusa os casos proibidos', () => {
    const casos: Array<[string, RegExp]> = [
      [bom.replace('COMMIT;', 'DROP TABLE lancamento;\nCOMMIT;'), /DROP/],
      [bom.replace('COMMIT;', 'ALTER TABLE ml_pedido ADD COLUMN x text;\nCOMMIT;'), /não permitido: ALTER TABLE ml_pedido/],
      [bom.replace('COMMIT;', 'ALTER TABLE fin_conta ADD COLUMN x text;\nCOMMIT;'), NP], // sem IF NOT EXISTS
      [bom.replace('COMMIT;', 'ALTER TABLE fin_conta ALTER COLUMN id TYPE int;\nCOMMIT;'), /ALTER COLUMN/],
      [bom.replace('COMMIT;', 'UPDATE lancamento SET valor = 0;\nCOMMIT;'), /UPDATE/],
      [bom.replace('COMMIT;', 'DELETE FROM fin_conta;\nCOMMIT;'), /DELETE/],
      [bom.replace('COMMIT;', 'TRUNCATE fin_conta;\nCOMMIT;'), /TRUNCATE/],
      [bom.replace('COMMIT;', 'ALTER TABLE fin_conta RENAME TO fin_x;\nCOMMIT;'), /RENAME/],
      [bom.replace('ALTER TABLE fin_conta ENABLE ROW LEVEL SECURITY;', ''), /sem RLS/],
      [bom.replace('CREATE TABLE IF NOT EXISTS', 'CREATE TABLE'), NP],
      [bom.replace('CREATE INDEX IF NOT EXISTS', 'CREATE INDEX'), NP],
      [bom.replace('BEGIN;', ''), /BEGIN/],
      [bom.replace(/fin_conta/g, 'conta_nova'), NP],
      [bom.replace('COMMIT;', 'ALTER TABLE fin_conta ADD CONSTRAINT x UNIQUE (id);\nCOMMIT;'), NP], // fora do bloco DO
      [bom.replace('COMMIT;', 'SELECT 1;\nCOMMIT;'), NP],
    ]
    for (const [sql, esperado] of casos) {
      expect(problemasSqlNovo('2026-12-10_fase2_fin_conta.sql', sql).join(' | '), sql).toMatch(esperado)
    }
    expect(problemasSqlNovo('nova_tabela.sql', bom).join(' | ')).toMatch(/nome fora do padrão/)
  })
  it('recusa os casos do Revisor (rodadas 1 e 2)', () => {
    const casos: Array<[string, RegExp]> = [
      [bom.replace('COMMIT;', "SELECT '--'; DROP TABLE lancamento;\nCOMMIT;"), /DROP/],
      [bom.replace('COMMIT;', "DO $$ BEGIN EXECUTE 'DR' || 'OP TABLE lancamento'; END $$;\nCOMMIT;"), /EXECUTE/],
      [bom.replace('COMMIT;', "INSERT INTO lancamento (id) VALUES ('x');\nCOMMIT;"), /não permitido: INSERT INTO lancamento/],
      [bom.replace('COMMIT;', 'COPY public.ml_pedido FROM stdin;\nCOMMIT;'), /COPY/],
      [bom.replace('COMMIT;', 'CREATE TRIGGER t AFTER INSERT ON lancamento FOR EACH ROW EXECUTE FUNCTION f();\nCOMMIT;'), /não permitido: CREATE TRIGGER/],
      [bom.replace('COMMIT;', 'CREATE POLICY p ON "public"."lancamento" USING (true);\nCOMMIT;'), /não permitido: CREATE POLICY/],
      [bom.replace('COMMIT;', 'CREATE RULE r AS ON SELECT TO lancamento DO INSTEAD NOTHING;\nCOMMIT;'), /não permitido: CREATE RULE/],
      [bom.replace('COMMIT;', 'GRANT ALL ON fin_conta TO anon;\nCOMMIT;'), /GRANT/],
      [bom.replace('COMMIT;', 'REVOKE ALL ON fin_conta FROM anon;\nCOMMIT;'), /REVOKE/],
      [bom.replace('COMMIT;', '/* DROP escondido */\nCOMMIT;'), /DROP/],
      [bom.replace('COMMIT;', "SELECT $x$ ' $x$; ALTER TABLE lancamento ADD COLUMN y text;\nCOMMIT;"), /não permitido: ALTER TABLE lancamento/],
      // rodada 2
      [bom.replace('COMMIT;', "SELECT E'\\' -- '; ALTER TABLE lancamento ADD COLUMN IF NOT EXISTS z text;\nCOMMIT;"), /E'/],
      [bom.replace('COMMIT;', "SELECT dblink_exec('host=x', 'DR' || 'OP TABLE lancamento');\nCOMMIT;"), /dblink/],
      [bom.replace('COMMIT;', 'MERGE INTO lancamento USING fin_conta ON true WHEN MATCHED THEN DO NOTHING;\nCOMMIT;'), /MERGE/],
      [bom.replace('COMMIT;', 'ALTER POLICY p ON lancamento USING (true);\nCOMMIT;'), /ALTER SEQUENCE\/POLICY/],
      [bom.replace('COMMIT;', 'CREATE OR REPLACE FUNCTION fin_f() RETURNS int AS $$ SELECT 1 $$ LANGUAGE sql;\nCOMMIT;'), /CREATE OR REPLACE/],
      [bom.replace('COMMIT;', "SET session_replication_role = 'replica';\nCOMMIT;"), /usa SET/],
      [bom.replace('COMMIT;', 'CREATE EXTENSION IF NOT EXISTS dblink;\nCOMMIT;'), /CREATE EXTENSION/],
      [bom.replace('COMMIT;', 'ALTER SEQUENCE fin_conta_seq RESTART;\nCOMMIT;'), /ALTER SEQUENCE/],
      [bom.replace('COMMIT;', 'ALTER VIEW v RENAME TO w;\nCOMMIT;'), /ALTER SEQUENCE\/POLICY\/FUNCTION\/VIEW/],
      // bloco DO com algo além do ADD CONSTRAINT idempotente
      [bom.replace("END IF;\nEND $$;", "END IF;\n  PERFORM 1;\nEND $$;"), NP],
      [bom.replace('ALTER TABLE fin_conta ADD CONSTRAINT', 'ALTER TABLE lancamento ADD CONSTRAINT'), NP],
      [bom.replace('COMMIT;', "COMMENT ON TABLE lancamento IS 'x';\nCOMMIT;"), NP],
    ]
    for (const [sql, esperado] of casos) {
      expect(problemasSqlNovo('2026-12-10_fase2_fin_conta.sql', sql).join(' | '), sql).toMatch(esperado)
    }
  })
  it('aceita os comandos da lista permitida', () => {
    const extra = bom.replace('COMMIT;', [
      'CREATE UNIQUE INDEX IF NOT EXISTS fin_conta_u ON "public"."fin_conta" (workspace_id, id);',
      'ALTER TABLE fin_conta ADD COLUMN IF NOT EXISTS saldo DECIMAL(14,2) NOT NULL DEFAULT 0, ADD COLUMN IF NOT EXISTS nome text;',
      "COMMENT ON TABLE fin_conta IS 'Contas bancárias; uma por banco';",
      "COMMENT ON COLUMN fin_conta.saldo IS 'calculado';",
      'COMMIT;',
    ].join('\n'))
    expect(problemasSqlNovo('2026-12-10_fase2_fin_conta.sql', extra)).toEqual([])
  })
  it('separa comandos respeitando aspas, $$ e comentários', () => {
    expect(separarComandos("BEGIN; SELECT ';' ; DO $$ BEGIN x; y; END $$; -- a;b\nCOMMIT;")).toEqual(['BEGIN', "SELECT ';'", 'DO $$ BEGIN x; y; END $$', '-- a;b\nCOMMIT'])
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
