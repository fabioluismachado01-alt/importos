BEGIN;

CREATE TABLE IF NOT EXISTS fin_caixa (
  id text PRIMARY KEY,
  workspace_id text NOT NULL REFERENCES workspace(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  nome text NOT NULL,
  banco text NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('CORRENTE', 'INVESTIMENTO')),
  aberta_em date NOT NULL,
  inicial_centavos bigint NOT NULL,
  -- Identificação da conta no OFX sem guardar o número: sha256(workspace:BANKID:ACCTID) e só os 4 últimos dígitos.
  ofx_conta_hash text CHECK (ofx_conta_hash ~ '^[a-f0-9]{64}$'),
  conta_final varchar(4) CHECK (conta_final ~ '^[0-9]{1,4}$'),
  created_at timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (id, workspace_id),
  UNIQUE (workspace_id, nome),
  CHECK (tipo = 'CORRENTE' OR inicial_centavos >= 0)
);

CREATE TABLE IF NOT EXISTS fin_transferencia (
  id text PRIMARY KEY,
  workspace_id text NOT NULL,
  chave text NOT NULL,
  origem_id text NOT NULL,
  destino_id text NOT NULL,
  data date NOT NULL,
  centavos bigint NOT NULL CHECK (centavos > 0),
  descricao text,
  -- Estorno = transferência inversa (destino → origem) ligada à original; uma por transferência.
  estorno_de_id text,
  created_at timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (id, workspace_id),
  UNIQUE (workspace_id, chave),
  UNIQUE (estorno_de_id, workspace_id),
  CHECK (origem_id <> destino_id),
  CHECK (estorno_de_id IS NULL OR estorno_de_id <> id),
  FOREIGN KEY (estorno_de_id, workspace_id) REFERENCES fin_transferencia(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  FOREIGN KEY (origem_id, workspace_id) REFERENCES fin_caixa(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  FOREIGN KEY (destino_id, workspace_id) REFERENCES fin_caixa(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS fin_transferencia_workspace_id_origem_id_idx ON fin_transferencia (workspace_id, origem_id);
CREATE INDEX IF NOT EXISTS fin_transferencia_workspace_id_destino_id_idx ON fin_transferencia (workspace_id, destino_id);
ALTER TABLE fin_caixa ENABLE ROW LEVEL SECURITY;
ALTER TABLE fin_transferencia ENABLE ROW LEVEL SECURITY;

COMMIT;
