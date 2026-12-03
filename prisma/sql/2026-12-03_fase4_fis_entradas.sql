BEGIN;

CREATE TABLE IF NOT EXISTS fis_entrada_registro (
  id text PRIMARY KEY,
  workspace_id text NOT NULL REFERENCES workspace(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  ambiente text NOT NULL CHECK (ambiente IN ('1', '2')),
  chave text NOT NULL CHECK (chave ~ '^[0-9]{6}[A-Z0-9]{12}[0-9]{26}$'),
  xml_sha256 text NOT NULL CHECK (xml_sha256 ~ '^[a-f0-9]{64}$'),
  numero text NOT NULL CHECK (numero ~ '^[0-9]{9}$'),
  serie text NOT NULL CHECK (serie ~ '^[0-9]{3}$'),
  emissao date NOT NULL,
  emitente text NOT NULL,
  quantidade_itens integer NOT NULL CHECK (quantidade_itens BETWEEN 1 AND 1000),
  total_centavos bigint NOT NULL CHECK (total_centavos >= 0),
  versao_snapshot integer NOT NULL DEFAULT 1 CHECK (versao_snapshot > 0),
  snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
  registrado_por text NOT NULL,
  created_at timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS fis_entrada_registro_workspace_ambiente_chave_key ON fis_entrada_registro (workspace_id, ambiente, chave);
CREATE INDEX IF NOT EXISTS fis_entrada_registro_workspace_created_idx ON fis_entrada_registro (workspace_id, created_at DESC);

ALTER TABLE fis_entrada_registro ENABLE ROW LEVEL SECURITY;
COMMIT;
