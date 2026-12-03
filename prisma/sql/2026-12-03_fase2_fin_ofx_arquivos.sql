-- Arquivos OFX usados na conciliação: o mesmo arquivo (sha256) na mesma conta é reconhecido
-- e avisado na tela. O conteúdo do arquivo não é guardado; só nome, hash e quantidade de linhas.
BEGIN;

CREATE TABLE IF NOT EXISTS fin_ofx_arquivo (
  id text PRIMARY KEY,
  workspace_id text NOT NULL,
  conta_id text NOT NULL,
  arquivo_sha256 text NOT NULL CHECK (arquivo_sha256 ~ '^[a-f0-9]{64}$'),
  arquivo_nome varchar(255) NOT NULL,
  qtd_linhas integer NOT NULL CHECK (qtd_linhas >= 0),
  registrado_por text NOT NULL,
  created_at timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (id, workspace_id),
  UNIQUE (workspace_id, conta_id, arquivo_sha256),
  FOREIGN KEY (conta_id, workspace_id) REFERENCES fin_caixa(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE
);

ALTER TABLE fin_conciliacao_ofx ADD COLUMN IF NOT EXISTS arquivo_id text;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fin_conciliacao_ofx_arquivo_id_workspace_id_fkey') THEN
    ALTER TABLE fin_conciliacao_ofx ADD CONSTRAINT fin_conciliacao_ofx_arquivo_id_workspace_id_fkey FOREIGN KEY (arquivo_id, workspace_id) REFERENCES fin_ofx_arquivo(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

ALTER TABLE fin_ofx_arquivo ENABLE ROW LEVEL SECURITY;

COMMIT;
