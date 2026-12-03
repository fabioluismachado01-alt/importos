BEGIN;
CREATE TABLE IF NOT EXISTS men_aluno (
  id text PRIMARY KEY,
  workspace_id text NOT NULL REFERENCES workspace(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  nome varchar(120) NOT NULL CHECK (length(trim(nome)) >= 2),
  modalidade varchar(20) NOT NULL CHECK (modalidade IN ('MENTORIA', 'BOLSISTA_CAMILA')),
  inicio date NOT NULL,
  fim date NOT NULL CHECK (fim >= inicio),
  aulas integer NOT NULL DEFAULT 0 CHECK (aulas BETWEEN 0 AND 6 AND (modalidade = 'MENTORIA' OR aulas = 0)),
  criado_em timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS men_aluno_workspace_id_fim_id_idx ON men_aluno (workspace_id, fim, id);
ALTER TABLE men_aluno ENABLE ROW LEVEL SECURITY;
COMMIT;
