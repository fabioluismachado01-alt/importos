-- Mantém permissões e linhas existentes; aulas anteriores ficam sem anotação.
BEGIN;
ALTER TABLE men_aula ADD COLUMN IF NOT EXISTS anotacoes varchar(500);
COMMIT;
