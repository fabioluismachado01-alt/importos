# ImportOS — Guia de Setup

## Pré-requisitos
- Node.js 20+
- Conta no Supabase (supabase.com)

## 1. Criar projeto no Supabase

1. Acesse https://supabase.com e crie um projeto
2. Anote as credenciais em **Settings → API**:
   - `Project URL`
   - `anon public key`
   - `service_role key`
3. Acesse **Settings → Database → Connection string → URI** e anote as duas:
   - Connection pooling (porta 6543) → `DATABASE_URL`
   - Direct connection (porta 5432) → `DIRECT_URL`

## 2. Configurar variáveis de ambiente

Edite o arquivo `.env.local` (já existe na raiz do projeto):

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhb...
SUPABASE_SERVICE_ROLE_KEY=eyJhb...
DATABASE_URL=postgresql://postgres.xxxx:SENHA@aws-0-us-east-1.pooler.supabase.com:6543/postgres?pgbouncer=true
DIRECT_URL=postgresql://postgres.xxxx:SENHA@aws-0-us-east-1.pooler.supabase.com:5432/postgres
```

Também edite o `.env` (usado pelo Prisma CLI):

```env
DATABASE_URL=postgresql://postgres.xxxx:SENHA@aws-0-us-east-1.pooler.supabase.com:6543/postgres?pgbouncer=true
DIRECT_URL=postgresql://postgres.xxxx:SENHA@aws-0-us-east-1.pooler.supabase.com:5432/postgres
```

## 3. Executar migrations e seed (só em banco LOCAL)

Para desenvolver, aponte `DATABASE_URL` e `DIRECT_URL` para um Postgres local
(ex.: `postgresql://postgres:postgres@localhost:5432/importos`). Os comandos abaixo
recusam banco remoto: `db:push:local` confere o ambiente, o `.env` e o `.env.local`,
e basta uma URL remota em qualquer um deles para parar.

```bash
# Gerar o client Prisma
npm run db:generate

# Criar as tabelas no banco LOCAL (recusa banco remoto/produção)
npm run db:push:local

# Popular dados iniciais (canais + usuário admin) — ver as variáveis abaixo
SEED_ADMIN_PASSWORD='uma-senha-longa-so-sua' CONFIRMO_PRODUCAO=1 npm run db:seed
```

### Variáveis dos scripts de banco

| Variável | Para que serve |
|---|---|
| `SEED_ADMIN_PASSWORD` | Senha do usuário admin criado por `prisma/seed.ts` e `prisma/seed-js.js` (mín. 12 caracteres). Não há senha no código: sem a variável o seed para. |
| `SEED_DEMO_PASSWORD` | Senha do usuário demo de `scripts/seed-demo.ts` e `scripts/seed-demo-full.ts` (mín. 12 caracteres). |
| `CONFIRMO_PRODUCAO` | Trava dos scripts que **escrevem** no banco (seeds, `fix-*`, `corrigir-*`, `limpar-*`, `reset-finance` etc.): sem `CONFIRMO_PRODUCAO=1` eles saem antes de qualquer acesso. |

Sobre o nome `CONFIRMO_PRODUCAO`: ele também é exigido no uso local, de propósito. O script
não tem como saber se a `DATABASE_URL` do seu ambiente aponta para o banco local ou para o
de produção, então quem roda confirma que sabe para onde está escrevendo. Use a variável
só na linha do comando (como no exemplo acima), **nunca** no `.env` ou no `.env.local`,
senão a trava deixa de valer para todos os scripts. Agentes de IA não rodam esses scripts
com a URL de produção.

### Variáveis do app em produção (Vercel)

| Variável | Obrigatória | Observação |
|---|---|---|
| `SESSION_SECRET` | sim | Mín. 32 caracteres. Sem ela o app recusa abrir sessões em produção. |
| `NEXT_PUBLIC_APP_URL` | sim | URL pública do app (ex.: `https://app.exemplo.com.br`). O retorno do OAuth do Mercado Livre volta para ela; sem ela a conexão ML dá erro em produção. |
| `ML_REDIRECT_URI` | para conectar o ML | Deve estar no mesmo domínio de `NEXT_PUBLIC_APP_URL` (o retorno exige a sessão do usuário). |

## 4. Criar usuário inicial no Supabase

No Supabase: **Authentication → Users → Add user**
- E-mail: seu email
- Senha: sua senha

> O workspace e a empresa são criados no primeiro login via onboarding.

## 5. Rodar o projeto

```bash
npm run dev
```

Acesse: http://localhost:3001

---

## Scripts disponíveis

| Script | Descrição |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm run db:generate` | Gera o Prisma Client |
| `npm run db:push:local` | Sincroniza o schema com um banco **local** (recusa produção) |
| `npm run db:migrate:local` | Cria migration num banco **local** (recusa produção) |
| `npm run db:seed` | Popula dados iniciais |
| `npm run db:studio` | Abre Prisma Studio (visualizador do banco) |

> Produção: mudanças de banco só por arquivo SQL aditivo em `prisma/sql/`, aplicado por quem tem acesso ao Supabase, depois de backup verificado. Nunca `db push` nem `migrate dev` contra produção.

## Deploy na Vercel

1. Suba o projeto para GitHub
2. Importe no Vercel
3. Configure as variáveis de ambiente no painel Vercel
4. Deploy automático a cada push na branch main
