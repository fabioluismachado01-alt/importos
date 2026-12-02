# Log de execução

## 02/12/2026 · Fase 0
- Equipe e regras definidas (EQUIPE.md).
- Achado de segurança: senha do banco de produção escrita em 4 arquivos de um repositório público. Senha removida do código; Fábio avisado para trocar a senha e tornar o repositório privado (o histórico do Git ainda contém a senha antiga).
- Backup diário: workflow criado (.github/workflows/backup-diario.yml); depende dos segredos DIRECT_URL e BACKUP_PASSPHRASE no GitHub e do repositório privado.
- Acessos: GitHub ok (escrita). Supabase e Vercel do ImportOS estão em outra conta (Hotmail); aguardando conexão.
