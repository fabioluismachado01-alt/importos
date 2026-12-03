# Próximos passos (handoff 03/12/2026)

## Branches
- `main`: produção. Contém o PR #1 (hotfix de segurança).
- `central/fase-1a`: segurança e testes. **PR #2 aberto**, aprovado pelo Revisor e pelo Diretor. Antes do merge: `SESSION_SECRET` (32+ caracteres) e `NEXT_PUBLIC_APP_URL` na Vercel (Production e Preview); depois do deploy, reconectar o Mercado Livre.
- `central/fase-1b`: layout escolhido (rotas.ts, menu em 8 áreas, Bem-vindo, privacidade em 4 níveis, paleta Ctrl+K). V-01..V-19 feitos; falta build final + Revisor.
- `central/fiscal-entrada`: trabalho do GPT (fases 2-7). Auditado; **não usar direto**.
- `central/fases-2-7-ajustes`: fiscal-entrada + correções do Revisor (datas informadas, SALDO_INICIAL, tolerância OFX, estorno, aulas de bolsista, ordem do SQL, sem dry-run Notaas). 303 testes.
- `central/integracao`: **branch de trabalho atual** = 1B + fases-2-7-ajustes. Feitos: merge, integração 2-6 e visual a-e.

## Falta em `central/integracao`
1. Visual a (incompleto): cabeçalhos das telas de Estoque (exceto movimentações), Fiscal, Repasses, Pedidos por arquivo e Operações no padrão da 1B.
2. Visual f: barra de status (sync ML, hora, dólar se houver fonte) + corrigir "Erro na sincronização" exibido em verde.
3. Visual g: números contando (400 ms, só 1ª carga), barras com stagger 30 ms, skeleton shimmer; nada com prefers-reduced-motion.
4. Visual h: `not-found.tsx` com a identidade; /mentorias "Em preparação" com a flag desligada.
5. Visual i: topbar com no máximo 2 linhas.
6. Visual j: Bem-vindo com saudação padrão do servidor.
7. Rodar tsc, vitest e next build (env fictícia; GROQ_API_KEY fictícia); prints em banco local fictício (scripts/central/ensaio-sql-local.sh); Revisor independente; PR para a main.

## Pendências de arquitetura (próxima rodada)
Plano de contas padrão Agilize; est_local; kits e sku_alias; ligação est_lote ↔ rateio_item; reabrir parcela baixada sem conta; B-08 (fixtures reais); R-14 e R-15.

## Regras que valem para qualquer agente
- Nenhum SQL em produção por agente. Os 17 arquivos de `prisma/sql` ainda **não** foram aplicados; o Fábio aplica, com backup do dia verificado.
- Sem push na main; tudo por PR que o Fábio aprova.
- Repo público: nada de segredo. Trocar a senha do banco e deixar o repo privado.
- Nenhuma função existente removida; URLs antigas viram redirect 307 via rotas.ts.
- Emissão real de NF-e (Notaas) só com homologação e aprovação do Fábio.
- Suspeitas de cálculo (ticket médio, DAS, DIFAL, curva ABC, rateio com qtd 0) estão no LOG.md: confirmar antes de corrigir.
