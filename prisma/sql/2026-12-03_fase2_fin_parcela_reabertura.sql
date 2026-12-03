-- Trilha de reabertura de uma baixa sem conta bancária. Não modifica o razão do caixa.
BEGIN;

CREATE TABLE IF NOT EXISTS fin_parcela_reabertura (
  id text PRIMARY KEY,
  workspace_id text NOT NULL,
  parcela_id text NOT NULL,
  versao integer NOT NULL CHECK (versao >= 1),
  liquidada_em_antes date NOT NULL,
  motivo varchar(120) NOT NULL CHECK (char_length(trim(motivo)) BETWEEN 3 AND 120),
  registrado_por text NOT NULL,
  created_at timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (parcela_id, workspace_id, versao),
  FOREIGN KEY (parcela_id, workspace_id) REFERENCES fin_parcela(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE
);

ALTER TABLE fin_parcela_reabertura ENABLE ROW LEVEL SECURITY;

COMMIT;
