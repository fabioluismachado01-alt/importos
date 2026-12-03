BEGIN;

CREATE TABLE IF NOT EXISTS fin_conta (
  id text PRIMARY KEY,
  workspace_id text NOT NULL REFERENCES workspace(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  chave text NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('PAGAR', 'RECEBER')),
  descricao text NOT NULL,
  contraparte text,
  categoria text,
  emissao date NOT NULL,
  created_at timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (id, workspace_id),
  UNIQUE (workspace_id, chave)
);

CREATE TABLE IF NOT EXISTS fin_parcela (
  id text PRIMARY KEY,
  conta_id text NOT NULL,
  workspace_id text NOT NULL,
  numero integer NOT NULL CHECK (numero > 0),
  vencimento date NOT NULL,
  valor_centavos bigint NOT NULL CHECK (valor_centavos > 0),
  liquidada_em date,
  created_at timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (conta_id, numero),
  FOREIGN KEY (conta_id, workspace_id) REFERENCES fin_conta(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE
);

-- Chave composta usada pelas FKs (parcela_id, workspace_id) da conciliação OFX e dos movimentos.
-- Fica aqui, junto da tabela, porque a conciliação (2026-12-03_fase2_fin_conciliacao_ofx) roda antes dos movimentos.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fin_parcela_id_workspace_id_key') THEN
    ALTER TABLE fin_parcela ADD CONSTRAINT fin_parcela_id_workspace_id_key UNIQUE (id, workspace_id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS fin_parcela_workspace_id_liquidada_em_vencimento_idx ON fin_parcela (workspace_id, liquidada_em, vencimento);
ALTER TABLE fin_conta ENABLE ROW LEVEL SECURITY;
ALTER TABLE fin_parcela ENABLE ROW LEVEL SECURITY;

COMMIT;
