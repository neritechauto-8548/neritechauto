#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/common.sh"
dev_use_java21
if [[ "${1:-}" != "--confirm-dev" || $# -ne 1 ]]; then
  dev_error "Uso: bash scripts/dev/migrate.sh --confirm-dev (faz backup e aplica migrations somente no DEV Supabase)."
  exit 2
fi
dev_load_env
dev_validate_database_target
command -v psql >/dev/null || { dev_error "psql não encontrado; migrations canceladas."; exit 1; }
command -v java >/dev/null || { dev_error "JDK 21 não encontrado."; exit 1; }
[[ -s "$DEV_ROOT/backend/target/saas-0.0.1-SNAPSHOT.jar" ]] || {
  dev_error "Backend compilado ausente; execute bash scripts/dev/setup.sh."; exit 1;
}

migration_user="${SPRING_FLYWAY_USER:-$SPRING_DATASOURCE_USERNAME}"
migration_password="${SPRING_FLYWAY_PASSWORD:-$SPRING_DATASOURCE_PASSWORD}"
history_state="$(PGPASSWORD="$migration_password" PGSSLMODE=verify-full psql --no-password \
  --host="$SUPABASE_DB_HOST" --port=5432 --username="$migration_user" \
  --dbname="$SUPABASE_DB_NAME" --set=ON_ERROR_STOP=1 --tuples-only --no-align \
  --command="select case when to_regclass('public.flyway_schema_history') is not null then 'history' when exists (select 1 from information_schema.tables where table_schema='public' and table_type='BASE TABLE') then 'untracked_tables' else 'empty' end")"
if [[ "$history_state" == "untracked_tables" ]]; then
  dev_error "Há tabelas públicas sem flyway_schema_history. Migration bloqueada para revisão; nenhum baseline automático será aplicado."
  exit 1
fi
[[ "$history_state" == "history" || "$history_state" == "empty" ]] || {
  dev_error "Não foi possível confirmar o estado Flyway do banco DEV."; exit 1;
}

backup_file="$("$SCRIPT_DIR/backup.sh")"
[[ -s "$backup_file" ]] || { dev_error "Backup ausente; migrations canceladas."; exit 1; }
dev_log "Backup verificado. Validando e aplicando somente migrations Flyway aditivas."
cd "$DEV_ROOT/backend"
java -jar target/saas-0.0.1-SNAPSHOT.jar \
  --spring.profiles.active=dev \
  --spring.main.web-application-type=none \
  --spring.task.scheduling.enabled=false \
  --neritech.flyway.migrate-only=true \
  --neritech.flyway.migrate-enabled=true \
  --neritech.seed.enabled=false \
  --neritech.bootstrap.enabled=false \
  --neritech.backoffice.bootstrap.nome= \
  --neritech.backoffice.bootstrap.email= \
  --neritech.backoffice.bootstrap.senha= \
  --neritech.backoffice.bootstrap.totp-segredo= \
  --neritech.backoffice.catalogo.importacoes.enabled=false \
  --assinatura.reconciliacao.enabled=false
dev_log "Flyway terminou após backup validado. Guarde o dump informado pelo script de backup."
