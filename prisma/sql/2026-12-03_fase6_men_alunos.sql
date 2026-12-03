-- Aulas não ficam em contador: a contagem é derivada de men_aula (uma fonte só).
-- Limite de 6 aulas vale só para MENTORIA e é conferido na aplicação; bolsista da Camila tem aulas gratuitas sem limite.
BEGIN;
CREATE TABLE IF NOT EXISTS men_aluno (
  id text PRIMARY KEY,
  workspace_id text NOT NULL REFERENCES workspace(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  nome varchar(120) NOT NULL CHECK (length(trim(nome)) >= 2),
  modalidade varchar(20) NOT NULL CHECK (modalidade IN ('MENTORIA', 'BOLSISTA_CAMILA')),
  inicio date NOT NULL,
  fim date NOT NULL CHECK (fim >= inicio),
  criado_em timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS men_aluno_workspace_id_fim_id_idx ON men_aluno (workspace_id, fim, id);
ALTER TABLE men_aluno ENABLE ROW LEVEL SECURITY;
COMMIT;
