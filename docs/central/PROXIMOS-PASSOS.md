# Próximos passos (handoff 03/12/2026)

## Branches
- `main`: produção. Contém o PR #1 (hotfix de segurança).
- `central/fase-1a`: segurança e testes. **PR #2 aberto**, aprovado pelo Revisor e pelo Diretor. Antes do merge: `SESSION_SECRET` (32+ caracteres) e `NEXT_PUBLIC_APP_URL` na Vercel (Production e Preview); depois do deploy, reconectar o Mercado Livre.
- `central/fase-1b`: layout escolhido (rotas.ts, menu em 8 áreas, Bem-vindo, privacidade em 4 níveis, paleta Ctrl+K). V-01..V-19 feitos; falta build final + Revisor.
- `central/fiscal-entrada`: trabalho do GPT (fases 2-7). Auditado; **não usar direto**.
- `central/fases-2-7-ajustes`: fiscal-entrada + correções do Revisor (datas informadas, SALDO_INICIAL, tolerância OFX, estorno, aulas de bolsista, ordem do SQL, sem dry-run Notaas). 303 testes.
- `central/integracao`: **branch de trabalho atual** = 1B + fases-2-7-ajustes. Feitos: merge, integração 2-6 e visual a-e.

## Integração visual 1B (03/12/2026)
- Visual a: cabeçalhos pendentes de Estoque, Fiscal, Repasses, Pedidos por arquivo e Operações no padrão oficial.
- Visual f: estado da sincronização ML, relógio de Brasília e cotação somente quando válida; falha em vermelho e sucesso parcial em âmbar.
- Visual g: contagem na primeira carga, barras desencontradas em 30 ms e esqueleto com brilho, respeitando redução de movimento.
- Visual h: página 404 com a marca; Mentorias permanece “Em preparação” com a flag desligada.
- Visual i: topo em até duas linhas. Visual j: o servidor já entrega saudação padrão no Bem-vindo.
- TypeScript, 342 testes e build com dados fictícios passaram. Os 17 arquivos SQL foram ensaiados duas vezes em PostgreSQL descartável, sem diferença com o schema Prisma. A revisão independente não apontou bloqueios para PR.

## Antes de liberar em produção
- PR para a `main`, sem push direto. O PR #2 trata da base 1A; coordenar os dois para não repetir mudanças.
- Validar o backup restaurável, as variáveis de sessão/URL e os arquivos SQL da revisão que for publicada (17 na integração 1B; 22 no lote de 03/12 com kits). Nenhum foi aplicado em produção nesta rodada. Conferir as funções na prévia antes de liberar a operação.
- Não ativar integrações e flags pendentes com dados reais sem homologação; a Fase 8 (paralelo e conciliação com o Tiny) continua aberta.

## Pendências de arquitetura (próxima rodada)
Veja [Conferência do lote](CONFERENCIA-LOTE.md) para o cadastro do plano contábil, reabertura sem banco, locais e sugestões de SKU por canal. Confirmar códigos oficiais com a Agilize. Contagem inicial, consulta, transferências internas e ajustes por recontagem foram desenvolvidos em revisão local pós-PR #4. Continuam pendentes a integração de baixas com os locais, baixa automática por apelido, baixa de kits, ligação est_lote ↔ rateio_item, B-08 (fixtures reais anonimizadas) e R-14.

## Regras que valem para qualquer agente
- Nenhum SQL em produção por agente. As migrações de `prisma/sql` deste upgrade **não** foram aplicadas em produção; o Fábio aplica, com backup do dia verificado.
- Sem push na main; tudo por PR que o Fábio aprova.
- Repo público: nada de segredo. Trocar a senha do banco e deixar o repo privado.
- Nenhuma função existente removida; URLs antigas viram redirect 307 via rotas.ts.
- Emissão real de NF-e (Notaas) só com homologação e aprovação do Fábio.
- Suspeitas de cálculo (ticket médio, DAS, DIFAL, curva ABC, rateio com qtd 0) estão no LOG.md: confirmar antes de corrigir.
