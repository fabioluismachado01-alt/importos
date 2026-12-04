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

## 02/12/2026 · Fase 1A (segurança e base de testes) — branch `central/fase-1a`
Base: `central/fase-0` + merge de `origin/hotfix/seguranca`. Um commit por código; nenhum SQL, nenhuma conexão com banco real.

Feito:
- **S-01** `/api/ml-proxy` fora das rotas públicas, exige sessão, usa só o token ML do workspace do usuário, sem CORS `*` nem OPTIONS (o hotfix já validava o caminho normalizado).
- **S-02** `deleteProduto`, `buscarTaxaML`, `atualizarCustoDesdeData` com sessão e filtro por workspace; achados do mesmo tipo corrigidos: `saveProduto`, `saveSocio`.
- **S-03** `getTokenValido`, `runAutoSyncInterno` e auxiliares movidos (texto idêntico) para `src/lib/ml-server.ts`.
- **S-04** `SESSION_SECRET` obrigatória em produção (erro na requisição, não no build).
- **S-05** seeds leem `SEED_ADMIN_PASSWORD`/`SEED_DEMO_PASSWORD`; trava `CONFIRMO_PRODUCAO` na 1ª linha dos 65 scripts que escrevem no banco.
- **S-06** service worker só guarda estáticos; cache antigo apagado.
- **S-07** origens do túnel só em `next dev`; proxy sem `includes('.')` nem `/api/seed-demo`, estáticos excluídos pelo `matcher`.
- **S-08** `state` do OAuth ML com HMAC + nonce na sessão (uso único, 10 min), callback confere membro do workspace, volta para `NEXT_PUBLIC_APP_URL`, sem log do `code`.
- **B-01** lock sincronizado (`npm ci` passa). **B-02** `.github/workflows/ci.yml` sem segredos. **B-03** `tests/actions-auth.test.ts`; achou e corrigiu `recalcularMes` e `upsertFreteDoRateio` sem checagem de sessão. **B-04** `tests/sql-aditivo.test.ts`.
- **B-05** caracterização de DAS, DIFAL e impostos (`estimarDIFALMensal` extraída da tela). **B-06** rateio: export → snapshot → `src/engines/rateio.ts`. **B-07** curva ABC: snapshot → `src/lib/curva-abc.ts`.
- **B-09** caracterização de `recalcularMes`, parte pura em `src/engines/recalculo-mes.ts`, script só-leitura `scripts/central/conferir-numeros.ts` (recusa Supabase, `BEGIN READ ONLY`). **B-10** `db:push:local`/`db:migrate:local` com trava de banco local.
- Resultado (antes da revisão): `tsc` sem erros; vitest 162 testes / 22 arquivos verdes (eram 91 / 8); `next build` com env fictícia ok (1 aviso que já existia: `crypto` em Edge via `instrumentation.ts`).

Pendente:
- **B-08** (fixtures reais anonimizadas e parsers por canal): depende da base restaurada.
- Fora do código, antes do merge na `main`: conferir/criar `SESSION_SECRET` no Vercel (sem ela o login para de funcionar em produção, de propósito); definir `NEXT_PUBLIC_APP_URL`; a conexão ML precisa ser iniciada no mesmo domínio de `ML_REDIRECT_URI` (o callback exige a sessão); trocar as senhas dos usuários admin/demo de seed (as antigas seguem no histórico do Git); repositório privado; senha do banco trocada.
- Efeito esperado: a ferramenta externa que chamava `/api/ml-proxy` sem login deixa de funcionar.
- `scripts/central/conferir-numeros.ts` ainda não rodou (sem base restaurada); precisa de `npx tsx` e não tem `@types/pg` (pasta `scripts` fica fora do `tsc` do projeto).
- R-14 (limite de login em memória), R-15 (`dev.log` versionado) e o painel CMV completo (PEPS) na conferência ficaram para depois.

Suspeitas de cálculo (suspeita, não alterada — os testes fixam o comportamento atual):
1. `recalcularMes`: o total de pedidos é lido da descrição com `(\d+)\s+pedidos`; "1.204 pedidos" conta 204, e o ticket médio sai inflado.
2. `getDREAnual` diz que `recalcularMes` ignora o `dlr_modo` do mês, mas `recalcularMes` aplica FIXO/percentual do mês; o DRE anual recalcula o DLR com o percentual global na leitura. Os dois podem divergir para meses com DLR fixo.
3. Curva ABC: `classe_lucro` é acumulada na ordem de faturamento, não de lucro; item com prejuízo pode sair "A" na curva de lucro; um SKU único sai "C" (o corte é `acumulado <= 80`, não "item que cruza 80%").
4. `calcularDASAnual` divide a alíquota por 100; se a alíquota estiver gravada em decimal (0,06), o DAS sai 100 vezes menor. O resto do sistema aceita os dois formatos (`toDecimalAliq`).
5. Simples (`calcularSimples`): RBT12 entre o máximo de uma faixa e o mínimo da próxima (ex.: 360.000,005) dá "Faixa não encontrada"; na 6ª faixa a alíquota efetiva cai e o simulador não soma o ICMS que passa a ser pago fora do DAS.
6. DIFAL: base de cálculo simples (valor da venda), não "por dentro"; FCP de 2% para todas as UFs menos SC; a aba Estimativa usa 3,5% fixo em vez da tabela por UF. A confirmar com o Especialista Fiscal.
7. Rateio: quantidade 0 gera custo `NaN` (divisão 0/0).

### Ajustes do Revisor (APROVADO COM AJUSTES) — mesma branch
- **1-4 (IDOR):** `saveDespesaFixa`, `upsertDespesaFixaTemplate`, `saveFornecedor` com `updateMany` + `workspace_id` + checagem de count; `salvarRateio` confere que todo `produto_id` é do workspace; `aplicarCustosRateio` grava custo só com `workspace_id`.
- **5:** `tests/escritas-por-id.test.ts` (AST do TypeScript) recusa update/delete/upsert/updateMany/deleteMany por id sem `workspace_id` em `src/actions`, `src/app/api` e `src/lib`, com 29 exceções justificadas (id já conferido contra o workspace). `tests/actions-auth.test.ts` passou a ler pela AST (corpo até o fim real da função; `export default`, `export const`, `export { }`); isso revelou `getMLListingTaxas`, que delega a checagem para `_fetchMLListing` (exceção com teste).
- **6:** verificador de SQL: palavras destrutivas no SQL bruto (+GRANT/REVOKE), tokenizador com aspas/`$$`/comentários, proíbe EXECUTE, INSERT/COPY, ALTER e CREATE TRIGGER/POLICY/RULE em tabela antiga; leitura recursiva; casos do Revisor como testes que falham.
- **7:** `so-banco-local.cjs` recusa se qualquer fonte (ambiente, `.env`, `.env.local`) tiver URL remota.
- **8:** SETUP.md documenta `CONFIRMO_PRODUCAO`, `SEED_ADMIN_PASSWORD`, `SEED_DEMO_PASSWORD` e as variáveis obrigatórias de produção.
- **9:** `import 'server-only'` em `src/lib/ml-server.ts` (pacote instalado, `npm ci` ok; vira módulo vazio nos testes).
- **10:** callback ML: em produção exige `NEXT_PUBLIC_APP_URL` (500 se faltar), sem fallback para o Host.
- **11:** service worker: cache primeiro só em `/_next/static/`; demais estáticos stale-while-revalidate.
- **12:** proxy: `/api/*` sem sessão recebe 401 JSON.
- Extra: `vitest.config.ts` → `.mts` (tirava um aviso de ESM).
- Resultado final: `tsc` sem erros; vitest 176 testes / 23 arquivos verdes (também com `CI=true TZ=UTC`); `next build` com env fictícia ok (mesmo aviso antigo de `crypto` em Edge).
- Pendente: item 13 vai para o B-08. O restante da lista "Pendente" acima continua valendo. Atenção no deploy: sem `NEXT_PUBLIC_APP_URL` em produção a conexão com o ML passa a dar erro.

### Fechamento da Fase 1A (Revisor: APROVADO) — dois furos fechados antes do PR
- **A:** SQL novo agora passa por uma **lista do que é permitido**, comando a comando (BEGIN/COMMIT, CREATE TABLE/INDEX IF NOT EXISTS, ALTER TABLE ENABLE RLS/ADD COLUMN IF NOT EXISTS, bloco DO só com ADD CONSTRAINT idempotente, INSERT INTO e COMMENT ON, sempre em tabela fin_/est_/vnd_/fis_/men_/aud_); o resto é recusado, além de E'...', CREATE EXTENSION, dblink, MERGE, SET, CREATE OR REPLACE, ALTER SEQUENCE/POLICY/FUNCTION/VIEW, EXECUTE e COPY. Os 6 legados (anteriores à Fase 1A) só passam pela checagem destrutiva.
- **B:** `so-banco-local.cjs` lê também `prisma/.env` e recusa qualquer `.env*` dentro de `prisma/`.
- **C:** o teste de escritas por id reconhece qualquer `<x>.<modelo>.<op>` (tx, db, this.prisma...).
- Resultado: `tsc` sem erros; vitest 180 testes / 23 arquivos; `next build` com env fictícia ok.

## 03/12/2026 · Ajustes do Revisor nas Fases 2–7 — branch `central/fases-2-7-ajustes`
Base: `origin/central/fiscal-entrada` (40093b9). Só negócio e banco; navegação, menu, identidade, privacidade e layout ficam para a integração com a 1B. Nenhum banco real tocado; o SQL novo ainda não foi aplicado em produção, então os arquivos de `prisma/sql` foram corrigidos no lugar.

Feito (um commit por item, cada um com teste):
1. **[ALTA] Ordem do SQL:** o `UNIQUE (id, workspace_id)` de `fin_parcela` foi para `2026-12-02_fase2_fin_contas.sql` (a conciliação OFX roda antes dos movimentos). `tests/sql-ordem-dependencias.test.ts` exige PK/UNIQUE criado antes de cada FK. `scripts/central/ensaio-sql-local.sh`: base da `main` (diff offline) + todos os `prisma/sql` em ordem, **duas vezes**, e `prisma migrate diff` banco × `schema.prisma` → **vazio**. Rodado em Postgres 16 local descartável (17 arquivos). Obs.: o `migrate diff` não compara CHECK; as CHECK são exercidas pelos testes de integração.
2. **[ALTA] Bolsistas:** sem a coluna `men_aluno.aulas` (e sem a CHECK que barrava bolsista); a contagem vem de `men_aula` (fonte única). Mentoria: limite de 6 conferido na action; bolsista da Camila: aulas gratuitas sem limite. Tela mostra contador/histórico também para bolsista.
3. **[ALTA] Datas informadas:** baixa manual, transferência, rendimento e movimento de estoque aceitam data (vazia = hoje em America/Sao_Paulo; nunca futura; não antes da abertura da conta). Saídas só consomem lotes com entrada até a data. Vendas por CSV e ML baixam na **data da venda**; a prévia simula o PEPS por data igual à gravação.
4. **[ALTA] `SALDO_INICIAL`:** movimento com data informada e custo (um por produto; corrigir = estornar e relançar). Saldo em 30/11 libera as vendas de dezembro.
5. **[ALTA] Conciliação OFX:** tolerância configurável (padrão ±5, máx. 30, conferida no servidor); valor diferente (até 10% da parcela) vira pendência **VALOR DIFERENTE** que, aprovada, grava o valor real e `juros_centavos`/`desconto_centavos`; sem par = **SEM LANÇAMENTO**; empate = CONFERIR.
6. **[MÉDIA] Saldo insuficiente** é aviso (cheque especial), não bloqueio, na baixa, transferência e conciliação.
7. **[MÉDIA] OFX:** vírgula decimal e milhar (`1.234,56`, `1,234.56`); FITID repetido ignora só a duplicata, com aviso; BANKID/ACCTID conferido contra a conta (1ª conciliação grava `ofx_conta_hash` = sha256 de workspace+conta e `conta_final` com 4 dígitos; divergência = aviso); dedupe do arquivo por sha256 em `fin_ofx_arquivo` (sem conteúdo) + `fin_conciliacao_ofx.arquivo_id`.
8. **[MÉDIA] Projeção 30 dias** inclui as vencidas em aberto no dia de hoje, separadas como "atrasadas".
9. **[MÉDIA] Estorno** por lançamento inverso (`estorno_de_id`, um por movimento): baixa/rendimento (reabre a parcela e libera o FITID via `fitid_ativo`), transferência (inversa) e estoque (saída devolve aos lotes; entrada/saldo inicial só com lote intacto). Botão "Estornar" (data + motivo) nos históricos de Bancos e Estoque.
10. **[BAIXA]** removidos `src/lib/central/nota-dry-run.ts` e o teste (chamavam a rota de emissão da Notaas); DECISOES.md: Notaas só com homologação; teste impede a volta.
11. **[MÉDIA] Casamento de SKU:** linha bloqueada não trava o CSV/ML: grava as aptas e lista as bloqueadas.

Testes de integração novos (`tests/integracao-*.test.ts`): rodam as server actions reais (sessão simulada) contra o Postgres do ensaio quando `ENSAIO_DB_URL` aponta para host local; sem a variável ficam pulados (CI).

Resultado: `tsc` sem erros; vitest 303 testes / 53 arquivos com o banco de ensaio (297 + 6 pulados sem ele; também com `CI=true TZ=UTC` e `TZ=America/Sao_Paulo`); verificador SQL da 1A (`sql-aditivo`) verde; `eslint` limpo nos arquivos alterados; `next build` com env fictícia ok (mesmo aviso antigo de `crypto` em Edge).

Comportamentos a saber:
- Venda estornada no estoque continua aparecendo como "JÁ REGISTRADA" se o mesmo pedido/item for reimportado (a chave da venda é única); relançar é manual.
- Baixa manual **sem** conta bancária não gera movimento, então não tem estorno; reabrir essa parcela fica para a próxima rodada.
- `saldo_anterior/saldo_posterior` de estoque são o saldo na data do movimento no momento do registro; lançamentos retroativos posteriores não reescrevem os anteriores.
- O hash da conta OFX (workspace + BANKID + ACCTID) não é sal secreto: evita guardar o número, mas é reversível por força bruta por quem tiver o banco.

Pendências da arquitetura (próxima rodada, não implementadas aqui):
- Plano de contas (`fin_plano_conta`, padrão Agilize) e classificação dos movimentos.
- `est_local` (estoque próprio × Full × outros locais).
- Kits (`est_kit_item`) e `sku_alias` / mapa de SKU por canal (`est_sku_mapa`).
- Ligação `est_lote` ↔ `rateio_item` (custo da importação no lote; teste de igualdade com o PEPS atual).


## 03/12/2026 · Fechamento dos itens visuais da 1B — central/integracao
- Base auditada: `279296f`, com a 1B oficial, os ajustes das fases 2–7 e o visual a–e do Claude. Nenhuma alteração em menu, privacidade, regras de negócio, variáveis de produção ou SQL.
- Concluído o restante de a e os itens f–j. A barra de status distingue erro, resultado parcial e sucesso da sessão, sem vender um registro antigo como sucesso; o dólar some quando a fonte não devolve número válido.
- A animação das barras marca somente as barras presentes no primeiro quadro, não as inseridas depois; a contagem, as barras e a animação do esqueleto respeitam a preferência de movimento reduzido.
- Checagens em ambiente descartável: `tsc --noEmit` verde, Vitest **342/342 em 58 arquivos**, `next build` verde, e ensaio dos **17 SQLs** duas vezes com diferença vazia no Prisma. Revisão independente sem bloqueio para PR.
- Produção não alterada. A janela de operação paralela com o Tiny, o backup externo verificado, a aplicação controlada das migrações e a homologação fiscal não são parte do fechamento visual.

## 03/12/2026 · Rodada em lote após a 1B
- Financeiro: plano de contas por espaço de trabalho. O dono cadastra os códigos informados pela contabilidade, escolhe débito e crédito por movimento e exporta o rascunho mensal com as classificações. Não há códigos Agilize presumidos ou envio automático. Estornos usam classificação invertida; transferências internas mantêm o tratamento anterior. Nenhum valor bancário é modificado pela classificação.
- Financeiro: parcela marcada como baixada sem conta pode ser reaberta com motivo, ator, data anterior e trilha de auditoria. Baixas com vínculo ativo em banco ou OFX continuam protegidas.
- Estoque: cadastro de locais próprios, Full e outros, sem atribuir saldos, alterar lotes ou mexer no PEPS. Cadastrar um local não movimenta estoque.
- Estoque: apelidos de SKU por canal sugerem o SKU vigente no CSV quando não há correspondência primária; a linha continua bloqueada até corrigir o arquivo e refazer a prévia.
- R-15: log de desenvolvimento deixou de ser versionado. Fase 8: passos separados para ensaio de esquema e conferência somente leitura.
- Alterações de banco são apenas aditivas e foram preparadas para ambiente descartável. Não aplicar em produção por agente. A entrega desta rodada deve usar um único PR e um único deploy de prévia; não promover ao domínio oficial sem verificação das dependências de produção.
- Fiscal de Entrada: prévia, cobrança, simulação e histórico usam a privacidade da 1B. O histórico oferece resumo CSV agregado por mês de Brasília e ambiente, sem chaves, valores, nomes, CNPJ ou SKU. Se só a tabela de registro estiver ausente, a prévia local continua disponível. Nenhum serviço fiscal foi chamado.
- Fase 5: conferência em lote de XMLs de saída e CSV de pedidos por marketplace no navegador. Pendências não geram baixa, emissão, importação automática ou comunicação externa.
- Estoque: composição de kits no catálogo, com quantidades editáveis por componente e validação contra aninhamento, produto inativo e cruzamento de espaços. Não expande baixas, não estima disponibilidade e não altera saldo, lote ou PEPS.
- Estoque (pós-PR #4): diário físico por produto/local, com contagem explícita (zero não é ausência), transferências internas atômicas e histórico de autor, data e referência. A trilha é independente da baixa, saldo geral, PEPS e integração Full. O próximo passo é tratar ajustes com justificativa e testar conciliação real antes de conectar baixas.
- Estoque (revisão local pós-PR #4): ajuste por recontagem em local ativo já contado. Movimento fica no diário físico com antes, depois, motivo, autor e data; posição desatualizada é rejeitada e igualdade não grava. Não altera o PEPS ou o estoque contábil.
