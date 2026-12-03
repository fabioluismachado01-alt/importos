-- Movimento nunca é apagado: corrige-se com ESTORNO (lançamento inverso ligado por estorno_de_id, um por movimento).
BEGIN;

CREATE TABLE IF NOT EXISTS est_movimento (
  id text PRIMARY KEY,
  workspace_id text NOT NULL REFERENCES workspace(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  produto_id text NOT NULL REFERENCES produto_catalogo(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  chave text NOT NULL,
  assinatura text NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('ENTRADA', 'SAIDA', 'INVENTARIO', 'SALDO_INICIAL', 'ESTORNO')),
  data date NOT NULL,
  saldo_anterior integer NOT NULL CHECK (saldo_anterior >= 0),
  variacao integer NOT NULL,
  saldo_posterior integer NOT NULL CHECK (saldo_posterior >= 0),
  observacao text NOT NULL,
  estorno_de_id text,
  registrado_por text NOT NULL,
  created_at timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (id, workspace_id),
  UNIQUE (workspace_id, chave),
  UNIQUE (estorno_de_id, workspace_id),
  CHECK ((tipo = 'ESTORNO') = (estorno_de_id IS NOT NULL)),
  CHECK (estorno_de_id IS NULL OR estorno_de_id <> id),
  FOREIGN KEY (estorno_de_id, workspace_id) REFERENCES est_movimento(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CHECK (saldo_posterior = saldo_anterior + variacao),
  CHECK ((tipo IN ('ENTRADA', 'SALDO_INICIAL') AND variacao > 0) OR (tipo = 'SAIDA' AND variacao < 0) OR tipo = 'INVENTARIO' OR (tipo = 'ESTORNO' AND variacao <> 0))
);

CREATE TABLE IF NOT EXISTS est_lote (
  id text PRIMARY KEY,
  workspace_id text NOT NULL,
  produto_id text NOT NULL REFERENCES produto_catalogo(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  movimento_id text NOT NULL,
  data_entrada date NOT NULL,
  inicial integer NOT NULL CHECK (inicial > 0),
  saldo integer NOT NULL CHECK (saldo >= 0 AND saldo <= inicial),
  custo_un_10000 bigint NOT NULL CHECK (custo_un_10000 > 0),
  created_at timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (id, workspace_id),
  UNIQUE (movimento_id, workspace_id),
  FOREIGN KEY (movimento_id, workspace_id) REFERENCES est_movimento(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS est_baixa_lote (
  id text PRIMARY KEY,
  workspace_id text NOT NULL,
  movimento_id text NOT NULL,
  lote_id text NOT NULL,
  quantidade integer NOT NULL CHECK (quantidade > 0),
  custo_un_10000 bigint NOT NULL CHECK (custo_un_10000 > 0),
  UNIQUE (movimento_id, lote_id),
  FOREIGN KEY (movimento_id, workspace_id) REFERENCES est_movimento(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  FOREIGN KEY (lote_id, workspace_id) REFERENCES est_lote(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS est_movimento_workspace_id_produto_id_data_idx ON est_movimento (workspace_id, produto_id, data);
CREATE INDEX IF NOT EXISTS est_lote_workspace_id_produto_id_saldo_idx ON est_lote (workspace_id, produto_id, saldo);
ALTER TABLE est_movimento ENABLE ROW LEVEL SECURITY;
ALTER TABLE est_lote ENABLE ROW LEVEL SECURITY;
ALTER TABLE est_baixa_lote ENABLE ROW LEVEL SECURITY;

COMMIT;
