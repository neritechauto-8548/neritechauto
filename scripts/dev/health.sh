#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/common.sh"
dev_load_env
dev_validate_database_target

command -v psql >/dev/null || { dev_error "psql não encontrado; instale PostgreSQL client tools."; exit 1; }
database_user="${SPRING_FLYWAY_USER:-$SPRING_DATASOURCE_USERNAME}"
database_password="${SPRING_FLYWAY_PASSWORD:-$SPRING_DATASOURCE_PASSWORD}"
database_identity="$(PGPASSWORD="$database_password" PGSSLMODE=verify-full psql --no-password \
  --host="$SUPABASE_DB_HOST" --port=5432 --dbname="$SUPABASE_DB_NAME" \
  --username="$database_user" --set=ON_ERROR_STOP=1 --tuples-only --no-align \
  --command="select current_database() || '|' || current_setting('server_version') || '|' || current_user")"
IFS='|' read -r actual_database postgres_version database_role <<< "$database_identity"
[[ "$actual_database" == "$SUPABASE_DB_NAME" ]] || { dev_error "A conexão autenticada retornou outro banco; verificação interrompida."; exit 1; }
dev_log "PostgreSQL autenticado: database=$actual_database, server=$postgres_version, role=$database_role."

flyway_identity="$(PGPASSWORD="$database_password" PGSSLMODE=verify-full psql --no-password \
  --host="$SUPABASE_DB_HOST" --port=5432 --dbname="$SUPABASE_DB_NAME" \
  --username="$database_user" --set=ON_ERROR_STOP=1 --tuples-only --no-align \
  --command="select count(*)::text || '|' || count(*) filter (where success)::text || '|' || coalesce((select version from public.flyway_schema_history where success order by installed_rank desc limit 1), 'none') from public.flyway_schema_history")"
IFS='|' read -r migration_count successful_count latest_migration <<< "$flyway_identity"
[[ "$migration_count" =~ ^[1-9][0-9]*$ && "$migration_count" == "$successful_count" ]] || {
  dev_error "O histórico Flyway está vazio ou contém migrations malsucedidas; confira o log privado do backend."; exit 1;
}
dev_log "Histórico Flyway lido: $successful_count migrations aplicadas; versão mais recente=$latest_migration. O backend também validou o histórico e não encontrou pendências."

dev_wait_for_url "http://127.0.0.1:8080/api/actuator/health/readiness" 3 \
  || { dev_error "Backend não está pronto ou não alcança o PostgreSQL DEV."; exit 1; }
for endpoint in \
  http://127.0.0.1:4200/auth/login \
  http://127.0.0.1:3000 \
  http://127.0.0.1:3001 \
  http://127.0.0.1:3002; do
  dev_wait_for_url "$endpoint" 3 || { dev_error "Serviço local não respondeu: $endpoint"; exit 1; }
done
dev_log "API, Angular SaaS, Landing Page, Portal do Cliente e Backoffice responderam."
