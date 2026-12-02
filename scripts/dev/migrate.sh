#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
codex_cloud=0
postgres_ready=0
args=()
for argument in "$@"; do
  case "$argument" in
    --codex-cloud) codex_cloud=1 ;;
    --postgres-ready) postgres_ready=1 ;;
    *) args+=("$argument") ;;
  esac
done
if (( codex_cloud )); then export DEV_ENV_FILE="$SCRIPT_DIR/../../.dev/codex-cloud-runtime.env"; fi
source "$SCRIPT_DIR/common.sh"
dev_use_java21
if [[ "${args[0]:-}" != "--confirm-dev" || ${#args[@]} -ne 1 ]]; then
  dev_error "Uso: bash scripts/dev/migrate.sh --confirm-dev [--codex-cloud] [--postgres-ready] (faz backup e aplica migrations somente no DEV)."
  exit 2
fi
dev_load_env
if (( codex_cloud && ! postgres_ready )); then dev_ensure_codex_postgres; fi
dev_validate_database_target
command -v psql >/dev/null || { dev_error "psql não encontrado; migrations canceladas."; exit 1; }
command -v java >/dev/null || { dev_error "JDK 21 não encontrado."; exit 1; }
[[ -s "$DEV_ROOT/backend/target/saas-0.0.1-SNAPSHOT.jar" ]] || {
  dev_error "Backend compilado ausente; execute bash scripts/dev/setup.sh."; exit 1;
}

migration_user="$DATABASE_USERNAME_DEV"
migration_password="$DATABASE_PASSWORD_DEV"
sslmode="$(dev_pg_sslmode)"
history_state="$(PGPASSWORD="$migration_password" PGSSLMODE="$sslmode" psql --no-password \
  --host="$DEV_DATABASE_HOST" --port="$DEV_DATABASE_PORT" --username="$migration_user" \
  --dbname="$DEV_DATABASE_NAME" --set=ON_ERROR_STOP=1 --tuples-only --no-align \
  --command="select case when to_regclass('public.flyway_schema_history') is not null then 'history' when exists (select 1 from information_schema.tables where table_schema='public' and table_type='BASE TABLE') then 'untracked_tables' else 'empty' end")"
if [[ "$history_state" == "untracked_tables" ]]; then
  dev_error "Há tabelas públicas sem flyway_schema_history. Migration bloqueada para revisão; nenhum baseline automático será aplicado."
  exit 1
fi
[[ "$history_state" == "history" || "$history_state" == "empty" ]] || {
  dev_error "Não foi possível confirmar o estado Flyway do banco DEV."; exit 1;
}

if [[ "$history_state" == "history" ]]; then
  source_state="$(python3 - "$DEV_ROOT/backend/src/main/resources/db/migration" <<'PY'
from pathlib import Path
import re
import sys

files = list(Path(sys.argv[1]).glob("V*__*.sql"))
if not files:
    raise SystemExit("[dev] ERRO: nenhum arquivo de migration Flyway V*.sql foi encontrado.")
def version(path):
    match = re.match(r"V([0-9]+(?:\.[0-9]+)*)__", path.name)
    if not match:
        raise SystemExit("[dev] ERRO: nome de migration Flyway incompatível.")
    return tuple(int(part) for part in match.group(1).split("."))
latest = max((version(path) for path in files))
print(f"{len(files)}|{'.'.join(map(str, latest))}")
PY
  )"
  history_state_detail="$(PGPASSWORD="$migration_password" PGSSLMODE="$sslmode" psql --no-password \
    --host="$DEV_DATABASE_HOST" --port="$DEV_DATABASE_PORT" --username="$migration_user" \
    --dbname="$DEV_DATABASE_NAME" --set=ON_ERROR_STOP=1 --tuples-only --no-align \
    --command="select count(*) filter (where success)::text || '|' || count(*) filter (where not success)::text || '|' || coalesce((select version from public.flyway_schema_history where success order by installed_rank desc limit 1), '') from public.flyway_schema_history")"
  IFS='|' read -r source_migration_count source_latest_version <<< "$source_state"
  IFS='|' read -r applied_migration_count failed_migration_count applied_latest_version <<< "$history_state_detail"
  if [[ "$applied_migration_count" == "$source_migration_count" \
      && "$failed_migration_count" == 0 \
      && "$applied_latest_version" == "$source_latest_version" ]]; then
    dev_log "Nenhuma migration pendente pela contagem e versão; o startup backend validará o histórico e os checksums Flyway."
    exit 0
  fi
fi

backup_file="$("$SCRIPT_DIR/backup.sh")"
[[ -s "$backup_file" ]] || { dev_error "Backup ausente; migrations canceladas."; exit 1; }
dev_log "Backup verificado. Validando e aplicando somente migrations Flyway aditivas no banco DEV configurado."
cd "$DEV_ROOT/backend"
java -jar target/saas-0.0.1-SNAPSHOT.jar \
  --spring.profiles.active=dev \
  --spring.main.web-application-type=servlet \
  --server.address=127.0.0.1 \
  --server.port=0 \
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
