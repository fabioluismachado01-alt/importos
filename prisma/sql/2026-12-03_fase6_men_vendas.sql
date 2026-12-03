BEGIN;
CREATE TABLE IF NOT EXISTS men_venda (
 aluno_id text NOT NULL,
 workspace_id text NOT NULL,
 conta_id text NOT NULL,
 criado_em timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY (aluno_id, workspace_id),
 UNIQUE (conta_id, workspace_id),
 FOREIGN KEY (aluno_id, workspace_id) REFERENCES men_aluno(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE,
 FOREIGN KEY (conta_id, workspace_id) REFERENCES fin_conta(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE
);
ALTER TABLE men_venda ENABLE ROW LEVEL SECURITY;
COMMIT;
