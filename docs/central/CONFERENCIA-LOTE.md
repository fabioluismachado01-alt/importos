# Lote após a Fase 1B: conferência e repasse

## O que o lote muda
- **Financeiro → Fechamento:** o dono cadastra as contas oficiais da contabilidade, filtra o mês e classifica o caixa com débito e crédito diferentes. O Excel continua sendo um rascunho; agora indica pendências e contém os códigos informados. Um estorno usa o par invertido do movimento original, mesmo que seja de outro mês. O Excel não é enviado automaticamente.
- **Financeiro → Contas:** uma baixa sem conta pode ser reaberta com motivo. Não faça este caminho para baixar, desfazer OFX ou estornar movimentos bancários; esses mantêm o fluxo atual.
- **Estoque → Produtos:** abra **Locais de estoque** para cadastrar depósitos próprios, Full e outros. Isso ainda não atribui saldo por local. PEPS e movimentos atuais continuam independentes.
- **Estoque → Produtos → Kits de produtos:** o dono configura as unidades de cada componente, edita quantidades e retira componentes sem excluir os produtos. Kits aninhados não são aceitos. A composição não gera baixa ou reserva.
- **Estoque → Produtos → Apelidos de SKU:** cadastre apelidos por canal. O CSV sugere apenas quando não existe SKU exato e um único produto ativo tem o apelido; a linha fica bloqueada até corrigir a origem e gerar nova prévia. Não autoriza baixa nem recalcula custo.
- **Fiscal → Entrada nacional:** a privacidade cobre a prévia, a cobrança, a simulação e o histórico. O CSV de repasse só contém mês, ambiente e contagem dos registros recentes, sem chaves, documentos, nomes, SKUs ou valores. A prévia local não depende da tabela nova e não transmite nada à SEFAZ.
- **Fiscal → Saídas:** compare até 25 XMLs locais com o CSV padronizado de um canal, preservando zeros à esquerda. Distingue itens compatíveis, divergências, chaves repetidas, XMLs sem vínculo e pedidos do CSV sem XML identificado. Não presumir fracionamento, total bruto ou autorização da SEFAZ. A conferência individual continua na mesma tela e mascara seus dados quando a privacidade está ativa.
- **Higiene:** `dev.log` fica só no computador e não volta ao Git. O roteiro da Fase 8 diferencia a cópia descartável do ensaio da cópia restaurada usada somente para conferência.

## Roteiro de homologação
1. Em um banco local vazio e só com dados fictícios, rode o ensaio de esquema a partir da base indicada no script. Confirme duas aplicações, diferença vazia com Prisma e depois rode os testes com o mesmo banco de ensaio.
2. No navegador, teste o cadastro e o fechamento com o dono. Verifique que código repetido ou conta de outro espaço não entra, que débito e crédito não podem ser a mesma conta, que o saldo não muda e que o Excel mostra as pendências.
3. Dê baixa sem conta numa parcela fictícia, reabra justificando e confira que volta para a projeção. Baixe outra parcela com conta e confirme que o botão de reabrir sem conta não aparece.
4. Cadastre um local fictício e confira que não muda o saldo geral, o estoque por marketplace ou o PEPS. Não confunda local cadastrado com saldo atribuído.
5. Guarde o arquivo baixado e os resultados da verificação dentro do ambiente de homologação; não use dados reais em captura de tela ou Git.

## Publicação
- Prévia: confirmar o commit no Vercel e conferir que a tela de login responde. Não subir cada alteração separadamente.
- Produção: confirmar backup restaurável e versão atual do banco. O dono aplica as migrações aditivas na ordem e confirma o esquema; quem publica confere a saúde e os fluxos antes de considerar pronta. Não reverta as tabelas para desfazer um deploy: mantenha o último deploy compatível disponível e trate rollback de banco como decisão separada.
- A aprovação do plano contábil oficial, a conciliação real com o Tiny, fixtures anonimizadas (B-08) e a homologação fiscal não são entregues por esta rodada.

## Evidências do lote de 03/12
- TypeScript e `next build` com variáveis fictícias: passaram.
- 372 testes em 65 arquivos, incluindo ações de classificação e exportação em PostgreSQL local.
- Os 22 arquivos SQL passaram em duas execuções contra um banco local descartável; diferença vazia com o schema Prisma. Nenhum SQL foi aplicado em produção.
- Revisão independente de Financeiro, Estoque e Fiscal sem bloqueios após os ajustes. Esta rodada não altera o layout oficial nem a operação do Tiny.
- Navegador com sessão em banco fictício: lançamentos classificados e exportados para Excel, checagem em 360 px, reabertura sem banco, cadastro por local, sugestão de apelido sem baixa e conferência de NF-e fictícia. No Fiscal, a máscara ocultou o emitente e CNPJ; o CSV de histórico não continha os identificadores ou valores da nota de ensaio.
- Conferência em lote de saídas: navegador com CSV Shopee e XML fictícios confirmou um pedido com itens compatíveis, um arquivo inválido, um pedido sem XML, zeros à esquerda e máscara de identificadores em 360 px. O fluxo de uma única nota continua disponível. Os testes também cobrem duplicidade e vínculo ambíguo.
- Kits: navegador em 360 px, com dados fictícios, confirmou cadastro de dois componentes, substituição de quantidade, remoção, recarregamento e máscara de nomes e contagens.
