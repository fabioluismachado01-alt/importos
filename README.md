This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

### Fiscal de entrada: conferência e registro interno

A rota `/fiscal/entrada` abre o XML no navegador por padrão. O registro interno fica
desligado até a configuração `CENTRAL_FISCAL_REGISTRO=1` em ambiente isolado,
após aplicar a migração aditiva `prisma/sql/2026-12-03_fase4_fis_entradas.sql`
no banco desse ambiente. Não use a base de produção para validar a prévia.
O registro exige papel OWNER/ADMIN no espaço da sessão, CNPJ destinatário
igual ao do cadastro e um SKU interno ativo e sem ambiguidade para cada item.
O arquivo original (até 700 KB para registro) é validado novamente no servidor;
o registro preserva os dados interpretados, o SHA-256 dos bytes e os vínculos,
não guarda o arquivo. Chave e ambiente não podem duplicar no mesmo espaço.

Este histórico não comprova autorização da SEFAZ e não gera movimentos de
estoque, custo, contas a pagar, escrituração ou emissão. Não use como substituto
do XML original nem importe XMLs reais em ambiente compartilhado de testes.

A revisão do XML mostra unidade comercial, valor unitário declarado e bruto
calculado, acréscimos/descontos por item e datas/valores das duplicatas. O total
das parcelas é confrontado com o líquido da fatura; diferenças para o total da
NF-e são destacadas separadamente. Nenhuma parcela ou data é presumida quando
não declarada, e a unidade comercial não é convertida para estoque. Esta
conferência não calcula custo contábil ou PEPS.

A simulação do estoque e contas a pagar roda no navegador. O usuário informa
SKU, quantidade na unidade de estoque e custo unitário explícito (até quatro
casas). Conversões e diferenças precisam de justificativa; itens não estocáveis
podem ser excluídos do estoque com motivo, sem alterar a cobrança da nota.
A projeção financeira usa só as parcelas declaradas e sem divergência. Não há
pré-preenchimento de custos, movimentação, provisionamento, envio ou salvamento.

### Outras conferências fiscais e Mentorias

O Fiscal também permite transcrever uma DUIMP em rascunho interno (JSON), comparar
uma devolução com a NF-e de origem e conferir uma NF-e nacional de saída contra
o pedido e o valor bruto informados. Nenhuma dessas telas consulta serviços
externos, emite notas ou grava lançamentos. O rascunho exige conferência fiscal
e não substitui dados oficiais nem calcula tributos.

Mentorias exige papel OWNER no espaço atual. Ative `CENTRAL_MENTORIAS=1` apenas
em ambiente isolado após a migração aditiva `prisma/sql/2026-12-03_fase6_men_alunos.sql`.
O primeiro cadastro guarda nome, modalidade, vigência e contador de aulas. O
alerta de vencimento aparece na tela; não há avisos enviados nem ligação ao
financeiro nesta versão.

A página de pedidos por arquivo usa um CSV normalizado da Central e confere um
pedido selecionado com o XML nacional de saída. Trata código, SKU e unidade
estritamente; não presume vínculo, conversão, autorização ou status real.
Leitura e comparação ficam no navegador e não gravam lançamentos.

Para o histórico de aulas de Mentorias no ambiente isolado, aplique também
`prisma/sql/2026-12-03_fase6_men_aulas.sql`. Uma aula grava data e tema junto do
contador; o histórico existente antes dessa etapa permanece como contagem sem
detalhes. O Radar é privado para OWNER e mostra os próximos sete dias e o último
dia de acesso, sem enviar avisos nem remover ninguém de grupos.
