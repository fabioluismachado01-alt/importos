BEGIN;

CREATE TABLE IF NOT EXISTS est_sku_alias (
  id text PRIMARY KEY,
  workspace_id text NOT NULL REFERENCES workspace(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  produto_id text NOT NULL REFERENCES produto_catalogo(id) ON DELETE CASCADE ON UPDATE CASCADE,
  canal text NOT NULL CHECK (canal IN ('MERCADO_LIVRE', 'SHOPEE', 'AMAZON', 'MAGALU', 'TIKTOK', 'CASAS_BAHIA')),
  alias varchar(100) NOT NULL CHECK (length(btrim(alias)) > 0 AND alias = btrim(alias)),
  created_at timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (workspace_id, canal, alias)
);

CREATE INDEX IF NOT EXISTS est_sku_alias_produto_id_idx ON est_sku_alias (produto_id);
ALTER TABLE est_sku_alias ENABLE ROW LEVEL SECURITY;

COMMIT;
