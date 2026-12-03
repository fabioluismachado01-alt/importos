#!/usr/bin/env bash
# Ensaio dos arquivos de prisma/sql num Postgres LOCAL descartável (ARQUITETURA 4.1).
# 1. cria a base com o schema da main (diff offline, sem conectar em produção);
# 2. aplica todos os arquivos de prisma/sql em ordem de nome, duas vezes (idempotência);
# 3. confere com `prisma migrate diff` que o banco ficou igual ao schema.prisma da branch.
# Uso: ENSAIO_DB_URL=postgresql://postgres:senha@localhost:5432/descartavel scripts/central/ensaio-sql-local.sh
# O banco indicado é APAGADO e recriado (schema public). Recusa qualquer host que não seja local.
set -euo pipefail
export PGOPTIONS='-c client_min_messages=warning'
cd "$(dirname "$0")/../.."
: "${ENSAIO_DB_URL:?Informe ENSAIO_DB_URL apontando para um Postgres local descartável}"
node -e "const {hostLocal}=require('./scripts/central/so-banco-local.cjs');if(!hostLocal(process.argv[1])){console.error('Recusado: ENSAIO_DB_URL não é local.');process.exit(1)}" "$ENSAIO_DB_URL"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
git show "${ENSAIO_BASE_REF:-origin/main}:prisma/schema.prisma" > "$TMP/base.prisma"
npx prisma migrate diff --from-empty --to-schema-datamodel "$TMP/base.prisma" --script > "$TMP/base.sql"
psql "$ENSAIO_DB_URL" -q -v ON_ERROR_STOP=1 -c 'DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;'
psql "$ENSAIO_DB_URL" -q -v ON_ERROR_STOP=1 -f "$TMP/base.sql"
for rodada in 1 2; do
  for f in $(ls prisma/sql/*.sql | sort); do
    psql "$ENSAIO_DB_URL" -q -v ON_ERROR_STOP=1 -f "$f" > /dev/null
  done
  echo "rodada $rodada: $(ls prisma/sql/*.sql | wc -l) arquivos aplicados"
done
DATABASE_URL="$ENSAIO_DB_URL" DIRECT_URL="$ENSAIO_DB_URL" \
  npx prisma migrate diff --from-url "$ENSAIO_DB_URL" --to-schema-datamodel prisma/schema.prisma --script > "$TMP/diff.sql"
if grep -qvE '^\s*(--.*)?$' "$TMP/diff.sql"; then
  echo "DIFERENÇA entre o banco ensaiado e prisma/schema.prisma:"; cat "$TMP/diff.sql"; exit 1
fi
echo "OK: banco ensaiado igual ao schema.prisma (diff vazio)."
