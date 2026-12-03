BEGIN;

CREATE TABLE IF NOT EXISTS fin_conciliacao_ofx (
  id text PRIMARY KEY,
  workspace_id text NOT NULL,
  conta_id text NOT NULL,
  parcela_id text NOT NULL,
  fitid text NOT NULL,
  data date NOT NULL,
  centavos bigint NOT NULL CHECK (centavos <> 0),
  registrado_por text NOT NULL,
  created_at timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (workspace_id, conta_id, fitid),
  UNIQUE (parcela_id, workspace_id),
  FOREIGN KEY (conta_id, workspace_id) REFERENCES fin_caixa(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  FOREIGN KEY (parcela_id, workspace_id) REFERENCES fin_parcela(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE
);

ALTER TABLE fin_conciliacao_ofx ENABLE ROW LEVEL SECURITY;

COMMIT;
