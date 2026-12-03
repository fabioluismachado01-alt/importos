BEGIN;
CREATE UNIQUE INDEX IF NOT EXISTS men_aluno_id_workspace_id_key ON men_aluno (id, workspace_id);
CREATE TABLE IF NOT EXISTS men_aula (
  id text PRIMARY KEY,
  aluno_id text NOT NULL,
  workspace_id text NOT NULL,
  numero integer NOT NULL CHECK (numero BETWEEN 1 AND 6),
  data date NOT NULL,
  tema varchar(120) NOT NULL CHECK (length(trim(tema)) >= 2),
  criado_em timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (aluno_id, workspace_id) REFERENCES men_aluno (id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS men_aula_aluno_id_workspace_id_numero_key ON men_aula (aluno_id, workspace_id, numero);
ALTER TABLE men_aula ENABLE ROW LEVEL SECURITY;
COMMIT;
