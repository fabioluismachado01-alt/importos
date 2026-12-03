-- Correção por estorno (nunca apagar): ESTORNO é o lançamento inverso de um movimento (estorno_de_id),
-- um por movimento. A parcela pode ser baixada de novo depois do estorno, por isso parcela_id não é único.
BEGIN;

CREATE TABLE IF NOT EXISTS fin_movimento_caixa (
  id text PRIMARY KEY,
  workspace_id text NOT NULL,
  conta_id text NOT NULL,
  parcela_id text,
  chave text NOT NULL,
  tipo text NOT NULL,
  data date NOT NULL,
  centavos bigint NOT NULL,
  juros_centavos bigint NOT NULL DEFAULT 0 CHECK (juros_centavos >= 0),
  desconto_centavos bigint NOT NULL DEFAULT 0 CHECK (desconto_centavos >= 0),
  descricao text NOT NULL,
  estorno_de_id text,
  registrado_por text NOT NULL,
  created_at timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (id, workspace_id),
  UNIQUE (workspace_id, chave),
  UNIQUE (estorno_de_id, workspace_id),
  CHECK ((tipo = 'ESTORNO') = (estorno_de_id IS NOT NULL)),
  CHECK (estorno_de_id IS NULL OR estorno_de_id <> id),
  CHECK (tipo IN ('RECEBIMENTO', 'PAGAMENTO') OR (juros_centavos = 0 AND desconto_centavos = 0)),
  CHECK (
    (tipo = 'RENDIMENTO' AND parcela_id IS NULL AND centavos > 0) OR
    (tipo = 'RECEBIMENTO' AND parcela_id IS NOT NULL AND centavos > 0) OR
    (tipo = 'PAGAMENTO' AND parcela_id IS NOT NULL AND centavos < 0) OR
    (tipo = 'ESTORNO' AND centavos <> 0)
  ),
  FOREIGN KEY (conta_id, workspace_id) REFERENCES fin_caixa(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  FOREIGN KEY (parcela_id, workspace_id) REFERENCES fin_parcela(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE,
  FOREIGN KEY (estorno_de_id, workspace_id) REFERENCES fin_movimento_caixa(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS fin_movimento_caixa_workspace_id_conta_id_idx ON fin_movimento_caixa (workspace_id, conta_id);
CREATE INDEX IF NOT EXISTS fin_movimento_caixa_parcela_id_workspace_id_idx ON fin_movimento_caixa (parcela_id, workspace_id);
ALTER TABLE fin_movimento_caixa ENABLE ROW LEVEL SECURITY;

COMMIT;
