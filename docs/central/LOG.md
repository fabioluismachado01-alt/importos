# Log de execução

## 02/12/2026 · Fase 0
- Equipe e regras definidas (EQUIPE.md).
- Achado de segurança: senha do banco de produção escrita em 4 arquivos de um repositório público. Senha removida do código; Fábio avisado para trocar a senha e tornar o repositório privado (o histórico do Git ainda contém a senha antiga).
- Backup diário: workflow criado (.github/workflows/backup-diario.yml); depende dos segredos DIRECT_URL e BACKUP_PASSPHRASE no GitHub e do repositório privado.
- Acessos: GitHub ok (escrita). Supabase e Vercel do ImportOS estão em outra conta (Hotmail); aguardando conexão.
- Supabase do ImportOS conectado (projeto awajdpi…, 24 MB, 41 tabelas). Todas as tabelas têm RLS ligado sem políticas: a API pública do Supabase não lê nada; o app acessa pelo Prisma.
- Cópia de segurança dentro do banco: schema `bkp_20261202` com as 41 tabelas (ml_pedido 13.142 linhas, lancamento 550). Protege contra erro nosso em migração; não protege contra alguém com a senha vazada. O backup fora do banco depende do workflow e dos segredos no GitHub.
