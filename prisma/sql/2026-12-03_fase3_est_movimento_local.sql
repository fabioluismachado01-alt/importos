BEGIN;

CREATE TABLE IF NOT EXISTS est_movimento_local (
  workspace_id text NOT NULL,
  chave text NOT NULL,
  produto_id text NOT NULL,
  origem_id text,
  destino_id text NOT NULL,
  quantidade integer NOT NULL CHECK (quantidade BETWEEN 0 AND 1000000),
  registrado_por text NOT NULL,
  referencia varchar(120),
  created_at timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT est_movimento_local_pkey PRIMARY KEY (workspace_id, chave),
  CHECK (origem_id IS NULL OR (origem_id <> destino_id AND quantidade > 0)),
  CONSTRAINT est_movimento_local_produto_id_workspace_id_fkey FOREIGN KEY (produto_id, workspace_id)
    REFERENCES produto_catalogo (id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT est_movimento_local_origem_id_workspace_id_fkey FOREIGN KEY (origem_id, workspace_id)
    REFERENCES est_local (id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT est_movimento_local_destino_id_workspace_id_fkey FOREIGN KEY (destino_id, workspace_id)
    REFERENCES est_local (id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS est_movimento_local_workspace_id_produto_id_origem_id_idx ON est_movimento_local (workspace_id, produto_id, origem_id);
CREATE INDEX IF NOT EXISTS est_movimento_local_workspace_id_produto_id_destino_id_idx ON est_movimento_local (workspace_id, produto_id, destino_id);
CREATE INDEX IF NOT EXISTS est_movimento_local_workspace_id_produto_id_created_at_idx ON est_movimento_local (workspace_id, produto_id, created_at);
ALTER TABLE est_movimento_local ENABLE ROW LEVEL SECURITY;

COMMIT;
