#!/usr/bin/env bash
# ==========================================================================
# FoodFlow — backup do Postgres (nível de teste/produção inicial).
# Faz pg_dump comprimido do container "db" do Supabase e mantém N dias.
# Agende no cron (ex.: diário às 3h):
#   0 3 * * * COMPOSE_DIR=/opt/supabase-project /opt/food-flow-system/infra/backup.sh >> /var/log/foodflow-backup.log 2>&1
# Para produção: complemente com PITR (pgBackRest/WAL-G) + cópia OFFSITE
# (rclone/scp para outro datacenter). Ver ADR-0002 §3.
# ==========================================================================
set -euo pipefail

COMPOSE_DIR="${COMPOSE_DIR:-/opt/supabase-project}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/foodflow}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
STAMP="$(date +%Y%m%d-%H%M%S)"
OUT="$BACKUP_DIR/foodflow-$STAMP.sql.gz"

mkdir -p "$BACKUP_DIR"

echo "[$(date)] iniciando backup -> $OUT"
( cd "$COMPOSE_DIR" && docker compose exec -T db \
    pg_dump -U postgres -d postgres --clean --if-exists ) | gzip -9 > "$OUT"

# valida que o arquivo não saiu vazio
if [ ! -s "$OUT" ]; then
  echo "[$(date)] ERRO: backup vazio, removendo $OUT"; rm -f "$OUT"; exit 1
fi

echo "[$(date)] backup ok ($(du -h "$OUT" | cut -f1)). limpando > $RETENTION_DAYS dias"
find "$BACKUP_DIR" -name 'foodflow-*.sql.gz' -mtime +"$RETENTION_DAYS" -delete

# OPCIONAL: cópia offsite (descomente e configure um remote rclone)
# rclone copy "$OUT" foodflow-offsite:backups/ && echo "[$(date)] offsite ok"

echo "[$(date)] concluído"
