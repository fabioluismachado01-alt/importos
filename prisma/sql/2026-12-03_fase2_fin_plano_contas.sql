BEGIN;

CREATE TABLE IF NOT EXISTS fin_plano_conta (
  id text PRIMARY KEY,
  workspace_id text NOT NULL REFERENCES workspace(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  codigo varchar(32) NOT NULL CHECK (codigo ~ '^[A-Za-z0-9][A-Za-z0-9._/-]*$'),
  nome varchar(120) NOT NULL CHECK (length(btrim(nome)) >= 2),
  created_at timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (id, workspace_id),
  UNIQUE (workspace_id, codigo)
);

CREATE TABLE IF NOT EXISTS fin_classificacao_caixa (
  movimento_id text NOT NULL,
  workspace_id text NOT NULL,
  debito_id text NOT NULL,
  credito_id text NOT NULL CHECK (credito_id <> debito_id),
  classificado_por text NOT NULL,
  updated_at timestamp(3) NOT NULL,
  PRIMARY KEY (movimento_id, workspace_id),
  FOREIGN KEY (movimento_id, workspace_id) REFERENCES fin_movimento_caixa(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  FOREIGN KEY (debito_id, workspace_id) REFERENCES fin_plano_conta(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  FOREIGN KEY (credito_id, workspace_id) REFERENCES fin_plano_conta(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS fin_classificacao_caixa_debito_id_workspace_id_idx ON fin_classificacao_caixa (debito_id, workspace_id);
CREATE INDEX IF NOT EXISTS fin_classificacao_caixa_credito_id_workspace_id_idx ON fin_classificacao_caixa (credito_id, workspace_id);
CREATE INDEX IF NOT EXISTS fin_movimento_caixa_workspace_id_data_id_idx ON fin_movimento_caixa (workspace_id, data, id);
ALTER TABLE fin_plano_conta ENABLE ROW LEVEL SECURITY;
ALTER TABLE fin_classificacao_caixa ENABLE ROW LEVEL SECURITY;

COMMIT;
