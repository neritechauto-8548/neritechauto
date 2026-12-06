#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEV_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
export DEV_ENV_FILE="$DEV_ROOT/.dev/codex-cloud-runtime.env"
source "$SCRIPT_DIR/common.sh"
script_started_at=$SECONDS

dev_use_java21
dev_use_node22
dev_load_env
dev_ensure_codex_postgres
dev_validate_database_target
[[ "$DEV_DATABASE_MODE" == codex-local && "$DEV_DATABASE_NAME" == nerisys ]] || {
  dev_error 'REL-32 só pode executar fixtures no PostgreSQL DEV nerisys.'
  exit 1
}

run_psql() {
  PGPASSWORD="$DATABASE_PASSWORD_DEV" psql --no-password -h 127.0.0.1 -p 5434 \
    -U "$DATABASE_USERNAME_DEV" -d nerisys -X -v ON_ERROR_STOP=1 "$@"
}

schema_contract="$(run_psql -Atc "select
  (select count(*) from information_schema.tables where table_schema='public' and table_name='lancamentos_compra') || '|' ||
  (select count(*) from information_schema.tables where table_schema='public' and table_name='itens_lancamento_compra') || '|' ||
  (select count(*) from flyway_schema_history where success and version='386')")"
[[ "$schema_contract" == '1|1|1' ]] || {
  dev_error 'Schema de compras ou versão Flyway DEV inesperados.'
  exit 1
}
dev_log 'Tabelas de compras e Flyway DEV validados; nenhuma migration será executada pelo runner.'

fixture_counts() {
  run_psql -Atc "select
    (select count(*) from lancamentos_compra where left(numero_documento, 5) = 'QA32_') || '|' ||
    (select count(*) from itens_lancamento_compra i join lancamentos_compra c on c.id=i.lancamento_id where left(c.numero_documento, 5) = 'QA32_')"
}

fixture_before="$(fixture_counts)"
[[ "$fixture_before" == '0|0' ]] || {
  dev_error "Marcadores REL-32 preexistentes encontrados ($fixture_before); nenhum registro foi alterado."
  exit 1
}

bash "$SCRIPT_DIR/health.sh" --codex-cloud --saas-only --postgres-ready
dev_ensure_qa_credentials

fixture_created=0
cleanup() {
  local status="$1"
  trap - EXIT
  if (( fixture_created )); then
    run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo32-limpar.sql" >/dev/null || status=1
    fixture_created=0
    local remaining
    remaining="$(fixture_counts)" || status=1
    if [[ -z "${remaining:-}" || "$remaining" != '0|0' ]]; then
      dev_error "Limpeza REL-32 deixou resíduos: ${remaining:-desconhecido}."
      status=1
    else
      dev_log 'Limpeza REL-32 verificada: zero lançamentos ou itens QA.'
    fi
  fi
  dev_log_duration 'runner dirigido da Curva ABC de compras' "$script_started_at"
  exit "$status"
}
trap 'cleanup $?' EXIT

fixture_started_at=$SECONDS
run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo32-criar.sql"
fixture_created=1
fixture_after="$(fixture_counts)"
[[ "$fixture_after" == '8|1007' ]] || {
  dev_error "Fixture REL-32 incompleta: $fixture_after."
  exit 1
}
dev_log_duration 'criação da fixture da Curva ABC de compras' "$fixture_started_at"

test_started_at=$SECONDS
cd "$DEV_ROOT/FrontEnd"
playwright_args=(
  tests/10-relatorios/central-relatorios/curva-abc-compras.spec.ts
  --project=dev-admin-chromium --reporter=list
)
if [[ -n "${RELATORIO_CURVA_ABC_COMPRAS_GREP:-}" ]]; then
  playwright_args+=(--grep "$RELATORIO_CURVA_ABC_COMPRAS_GREP")
fi
E2E_ENVIRONMENT=dev E2E_PROFILE=admin dev_yarn playwright test "${playwright_args[@]}"
dev_log_duration 'Playwright dirigido REL-32' "$test_started_at"
