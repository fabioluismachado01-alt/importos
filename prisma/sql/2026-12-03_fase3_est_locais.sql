BEGIN;

CREATE TABLE IF NOT EXISTS est_local (
  id text PRIMARY KEY,
  workspace_id text NOT NULL REFERENCES workspace(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  codigo varchar(32) NOT NULL CHECK (codigo ~ '^[A-Z0-9]+([-_][A-Z0-9]+)*$'),
  nome varchar(120) NOT NULL CHECK (length(btrim(nome)) >= 2),
  tipo text NOT NULL CHECK (tipo IN ('PROPRIO', 'FULL', 'OUTRO')),
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamp(3) NOT NULL,
  UNIQUE (id, workspace_id),
  UNIQUE (workspace_id, codigo)
);

CREATE INDEX IF NOT EXISTS est_local_workspace_id_tipo_ativo_idx ON est_local (workspace_id, tipo, ativo);
ALTER TABLE est_local ENABLE ROW LEVEL SECURITY;

COMMIT;
