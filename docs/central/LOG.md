# Log de execução

## 02/12/2026 · Fase 0
- Equipe e regras definidas (EQUIPE.md).
- Achado de segurança: senha do banco de produção escrita em 4 arquivos de um repositório público. Senha removida do código; Fábio avisado para trocar a senha e tornar o repositório privado (o histórico do Git ainda contém a senha antiga).
- Backup diário: workflow criado (.github/workflows/backup-diario.yml); depende dos segredos DIRECT_URL e BACKUP_PASSPHRASE no GitHub e do repositório privado.
- Acessos: GitHub ok (escrita). Supabase e Vercel do ImportOS estão em outra conta (Hotmail); aguardando conexão.
- Supabase do ImportOS conectado (projeto awajdpi…, 24 MB, 41 tabelas). Todas as tabelas têm RLS ligado sem políticas: a API pública do Supabase não lê nada; o app acessa pelo Prisma.
- Cópia de segurança dentro do banco: schema `bkp_20261202` com as 41 tabelas (ml_pedido 13.142 linhas, lancamento 550). Protege contra erro nosso em migração; não protege contra alguém com a senha vazada. O backup fora do banco depende do workflow e dos segredos no GitHub.
- Arquitetura entregue (guardada fora do repositório enquanto ele for público). Proposta aprovada pelo Diretor: inserir uma Fase 1A de segurança e base de testes antes da parte visual.
- Hotfix de segurança na rota pública de proxy do Mercado Livre + senha fora dos scripts: revisado pelo Revisor (aprovado com ajustes, aplicados), 91 testes passando. PR #1 aberto para a main; o push direto em produção é bloqueado nesta sessão, então o merge é feito pelo Fábio.
- Levantamento fiscal do Tiny parcial (o Chrome do Fábio desconectou); arquivo entregue ao Fábio e guardado fora do repositório.
- Usuário demo existe em produção, com senha escrita em script público; está só no workspace de demonstração. Verificar na Fase 1A se todas as consultas filtram por workspace.
