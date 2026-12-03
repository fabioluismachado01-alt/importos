BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS produto_catalogo_id_workspace_id_key ON produto_catalogo (id, workspace_id);

CREATE TABLE IF NOT EXISTS est_kit_item (
  workspace_id text NOT NULL,
  kit_id text NOT NULL,
  componente_id text NOT NULL,
  quantidade integer NOT NULL CHECK (quantidade BETWEEN 1 AND 1000000),
  CONSTRAINT est_kit_item_pkey PRIMARY KEY (workspace_id, kit_id, componente_id),
  CHECK (kit_id <> componente_id),
  CONSTRAINT est_kit_item_kit_id_workspace_id_fkey
    FOREIGN KEY (kit_id, workspace_id) REFERENCES produto_catalogo(id, workspace_id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT est_kit_item_componente_id_workspace_id_fkey
    FOREIGN KEY (componente_id, workspace_id) REFERENCES produto_catalogo(id, workspace_id) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS est_kit_item_workspace_id_componente_id_idx ON est_kit_item(workspace_id, componente_id);
ALTER TABLE est_kit_item ENABLE ROW LEVEL SECURITY;
COMMIT;
