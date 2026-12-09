#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
health_script_started_at=$SECONDS
codex_cloud=0
saas_only=0
backoffice_only=0
postgres_ready=0
for argument in "$@"; do
  case "$argument" in
    --codex-cloud) codex_cloud=1 ;;
    --saas-only) saas_only=1 ;;
    --backoffice-only) backoffice_only=1 ;;
    --postgres-ready) postgres_ready=1 ;;
    *) printf '[dev] ERRO: opção desconhecida: %s.\n' "$argument" >&2; exit 2 ;;
  esac
done
if (( saas_only && backoffice_only )); then
  printf '[dev] ERRO: --saas-only e --backoffice-only são modos exclusivos.\n' >&2
  exit 2
fi
if (( codex_cloud )); then export DEV_ENV_FILE="$SCRIPT_DIR/../../.dev/codex-cloud-runtime.env"; fi
source "$SCRIPT_DIR/common.sh"
dev_load_env
if (( codex_cloud && ! postgres_ready )); then dev_ensure_codex_postgres; fi
dev_validate_database_target

command -v psql >/dev/null || { dev_error "psql não encontrado; instale PostgreSQL client tools."; exit 1; }
database_health_started_at=$SECONDS
database_user="$DATABASE_USERNAME_DEV"
database_password="$DATABASE_PASSWORD_DEV"
sslmode="$(dev_pg_sslmode)"
select_one="$(PGPASSWORD="$database_password" PGSSLMODE="$sslmode" psql --no-password \
  --host="$DEV_DATABASE_HOST" --port="$DEV_DATABASE_PORT" --dbname="$DEV_DATABASE_NAME" \
  --username="$database_user" --set=ON_ERROR_STOP=1 --tuples-only --no-align \
  --command='select 1')"
[[ "$select_one" == "1" ]] || { dev_error "SELECT 1 não retornou o resultado esperado."; exit 1; }
dev_log "PostgreSQL respondeu SELECT 1."
database_identity="$(PGPASSWORD="$database_password" PGSSLMODE="$sslmode" psql --no-password \
  --host="$DEV_DATABASE_HOST" --port="$DEV_DATABASE_PORT" --dbname="$DEV_DATABASE_NAME" \
  --username="$database_user" --set=ON_ERROR_STOP=1 --tuples-only --no-align \
  --command="select current_database() || '|' || current_schema() || '|' || current_setting('server_version') || '|' || current_user")"
IFS='|' read -r actual_database actual_schema postgres_version database_role <<< "$database_identity"
[[ "$actual_database" == "$DEV_DATABASE_NAME" ]] || { dev_error "A conexão autenticada retornou outro banco; verificação interrompida."; exit 1; }
[[ "$actual_schema" == "public" ]] || { dev_error "A conexão autenticada retornou schema diferente de public; verificação interrompida."; exit 1; }
expected_database_role="${database_user%%.*}"
[[ "$database_role" == "$expected_database_role" || "$database_role" == "$database_user" ]] || {
  dev_error "A role autenticada não corresponde à role DEV configurada; verificação interrompida."; exit 1;
}
dev_log "PostgreSQL autenticado: database=$actual_database, schema=$actual_schema, server=$postgres_version, role=$database_role."

flyway_identity="$(PGPASSWORD="$database_password" PGSSLMODE="$sslmode" psql --no-password \
  --host="$DEV_DATABASE_HOST" --port="$DEV_DATABASE_PORT" --dbname="$DEV_DATABASE_NAME" \
  --username="$database_user" --set=ON_ERROR_STOP=1 --tuples-only --no-align \
  --command="select count(*)::text || '|' || count(*) filter (where success)::text || '|' || coalesce((select version from public.flyway_schema_history where success order by installed_rank desc limit 1), 'none') from public.flyway_schema_history")"
IFS='|' read -r migration_count successful_count latest_migration <<< "$flyway_identity"
[[ "$migration_count" =~ ^[1-9][0-9]*$ && "$migration_count" == "$successful_count" ]] || {
  dev_error "O histórico Flyway está vazio ou contém migrations malsucedidas; confira o log privado do backend."; exit 1;
}
dev_log "Histórico Flyway lido: $successful_count migrations aplicadas; versão mais recente=$latest_migration. O backend também validou o histórico e não encontrou pendências."
dev_log_duration "conexão, integridade e Flyway" "$database_health_started_at"

services_health_started_at=$SECONDS
dev_wait_for_url "http://127.0.0.1:8080/api/actuator/health/readiness" 3 \
  || { dev_error "Backend não está pronto ou não alcança o PostgreSQL DEV."; exit 1; }
endpoints=()
if (( ! backoffice_only )); then
  endpoints+=(http://127.0.0.1:4200/auth/login)
fi
if (( ! saas_only && ! backoffice_only )); then
  endpoints+=(http://127.0.0.1:3000 http://127.0.0.1:3001 http://127.0.0.1:3002)
fi
if (( backoffice_only )); then
  endpoints+=(http://127.0.0.1:3002)
fi
for endpoint in "${endpoints[@]}"; do
  dev_wait_for_url "$endpoint" 3 || { dev_error "Serviço local não respondeu: $endpoint"; exit 1; }
done
if (( saas_only )); then
  dev_log "API e Angular SaaS responderam."
elif (( backoffice_only )); then
  dev_log "API e Backoffice responderam."
else
  dev_log "API, Angular SaaS, Landing Page, Portal do Cliente e Backoffice responderam."
fi
dev_log_duration "health checks das aplicações" "$services_health_started_at"
dev_log_duration "execução total do health.sh" "$health_script_started_at"
