BEGIN;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fin_parcela_id_workspace_id_key') THEN
    ALTER TABLE fin_parcela ADD CONSTRAINT fin_parcela_id_workspace_id_key UNIQUE (id, workspace_id);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS fin_movimento_caixa (
  id text PRIMARY KEY,
  workspace_id text NOT NULL,
  conta_id text NOT NULL,
  parcela_id text,
  chave text NOT NULL,
  tipo text NOT NULL,
  data date NOT NULL,
  centavos bigint NOT NULL,
  descricao text NOT NULL,
  registrado_por text NOT NULL,
  created_at timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (workspace_id, chave),
  UNIQUE (parcela_id, workspace_id),
  CHECK (
    (tipo = 'RENDIMENTO' AND parcela_id IS NULL AND centavos > 0) OR
    (tipo = 'RECEBIMENTO' AND parcela_id IS NOT NULL AND centavos > 0) OR
    (tipo = 'PAGAMENTO' AND parcela_id IS NOT NULL AND centavos < 0)
  ),
  FOREIGN KEY (conta_id, workspace_id) REFERENCES fin_caixa(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  FOREIGN KEY (parcela_id, workspace_id) REFERENCES fin_parcela(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS fin_movimento_caixa_workspace_id_conta_id_idx ON fin_movimento_caixa (workspace_id, conta_id);
ALTER TABLE fin_movimento_caixa ENABLE ROW LEVEL SECURITY;

COMMIT;
