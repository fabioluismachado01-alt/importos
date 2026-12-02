// B-04: confere os arquivos de prisma/sql contra a regra "só aditivo" (ARQUITETURA 4.1).
import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { problemasDestrutivos, problemasSqlNovo } from './helpers/sql-aditivo'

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

const arquivos = readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort()

describe('prisma/sql só aditivo (B-04)', () => {
  it('arquivos legados não têm comando destrutivo', () => {
    for (const f of arquivos.filter((a) => LEGADOS.has(a))) {
      expect(problemasDestrutivos(readFileSync(join(DIR, f), 'utf8')), f).toEqual([])
    }
  })
  it('todo arquivo novo segue as regras completas', () => {
    for (const f of arquivos.filter((a) => !LEGADOS.has(a))) {
      expect(problemasSqlNovo(f, readFileSync(join(DIR, f), 'utf8')), f).toEqual([])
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
})
