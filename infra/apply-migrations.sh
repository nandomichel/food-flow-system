#!/usr/bin/env bash
# ==========================================================================
# FoodFlow — aplica o schema base + migrações na ordem correta.
# Dois modos:
#   1) DATABASE_URL definido  -> usa psql do host
#        export DATABASE_URL="postgres://postgres.<POOLER_TENANT_ID>:<POSTGRES_PASSWORD>@<API_DOMAIN>:5432/postgres"
#        ./infra/apply-migrations.sh
#   2) Sem DATABASE_URL        -> usa o container "db" do compose do Supabase
#        (rode de dentro de supabase-project/ OU informe COMPOSE_DIR)
#        COMPOSE_DIR=/opt/supabase-project ./infra/apply-migrations.sh
# Idempotente para 0002/0003; rode o schema base só uma vez (banco novo).
# ==========================================================================
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BASE="$REPO_ROOT/js/supabase-migration.sql"
M1="$REPO_ROOT/js/migrations/0002_marketplace.sql"
M2="$REPO_ROOT/js/migrations/0003_payments.sql"

FILES=("$BASE" "$M1" "$M2")

apply() {
  local f="$1"
  [ -f "$f" ] || { echo "ERRO: não encontrei $f"; exit 1; }
  echo ">>> aplicando: $(basename "$f")"
  if [ -n "${DATABASE_URL:-}" ]; then
    psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f"
  else
    ( cd "${COMPOSE_DIR:-.}" && docker compose exec -T db \
        psql -U postgres -d postgres -v ON_ERROR_STOP=1 ) < "$f"
  fi
}

echo "== FoodFlow :: aplicando schema base + migrações =="
for f in "${FILES[@]}"; do apply "$f"; done
echo "== Concluído com sucesso =="
