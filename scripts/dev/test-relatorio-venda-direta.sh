#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEV_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
start_args=()
if [[ "${1:-}" == "--start" ]]; then
  start_args+=(--start)
  shift
fi
if (($#)); then
  echo "Uso: $0 [--start]" >&2
  exit 2
fi
export DEV_ENV_FILE="$DEV_ROOT/.dev/codex-cloud-runtime.env"
source "$SCRIPT_DIR/common.sh"
dev_load_env
dev_ensure_codex_postgres
dev_validate_database_target

run_psql() {
  PGPASSWORD="$DATABASE_PASSWORD_DEV" psql \
    -h 127.0.0.1 -p 5434 -U "$DATABASE_USERNAME_DEV" -d nerisys \
    -X -v ON_ERROR_STOP=1 "$@"
}

fixture_created=0
cleanup() {
  local status="$1"
  trap - EXIT
  if (( fixture_created )); then
    run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo12-limpar.sql" || status=1
    fixture_created=0
  fi
  exit "$status"
}
trap 'cleanup $?' EXIT

run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo12-criar.sql"
fixture_created=1
bash "$SCRIPT_DIR/test.sh" --codex-cloud --saas-only --skip-stripe-health "${start_args[@]}" \
  --grep 'Relatório Venda direta'
