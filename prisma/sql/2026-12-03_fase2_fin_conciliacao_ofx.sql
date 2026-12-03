-- fitid_ativo = fitid enquanto o vínculo vale; vira NULL quando a baixa é estornada, liberando a linha
-- do extrato para outro vínculo. O histórico (fitid) nunca é apagado.
BEGIN;

CREATE TABLE IF NOT EXISTS fin_conciliacao_ofx (
  id text PRIMARY KEY,
  workspace_id text NOT NULL,
  conta_id text NOT NULL,
  parcela_id text NOT NULL,
  fitid text NOT NULL,
  fitid_ativo text CHECK (fitid_ativo IS NULL OR fitid_ativo = fitid),
  data date NOT NULL,
  centavos bigint NOT NULL CHECK (centavos <> 0),
  registrado_por text NOT NULL,
  created_at timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (workspace_id, conta_id, fitid_ativo),
  FOREIGN KEY (conta_id, workspace_id) REFERENCES fin_caixa(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  FOREIGN KEY (parcela_id, workspace_id) REFERENCES fin_parcela(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS fin_conciliacao_ofx_workspace_id_conta_id_fitid_idx ON fin_conciliacao_ofx (workspace_id, conta_id, fitid);
CREATE INDEX IF NOT EXISTS fin_conciliacao_ofx_parcela_id_workspace_id_idx ON fin_conciliacao_ofx (parcela_id, workspace_id);
ALTER TABLE fin_conciliacao_ofx ENABLE ROW LEVEL SECURITY;

COMMIT;
