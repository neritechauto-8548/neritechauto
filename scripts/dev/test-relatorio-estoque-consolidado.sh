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
  dev_error 'REL-35 só pode executar fixtures no PostgreSQL DEV nerisys.'
  exit 1
}

run_psql() {
  PGPASSWORD="$DATABASE_PASSWORD_DEV" psql --no-password -h 127.0.0.1 -p 5434 \
    -U "$DATABASE_USERNAME_DEV" -d nerisys -X -v ON_ERROR_STOP=1 "$@"
}

schema_contract="$(run_psql -Atc "select
  (select count(*) from information_schema.tables where table_schema='public' and table_name='produtos') || '|' ||
  (select count(*) from information_schema.tables where table_schema='public' and table_name='estoques') || '|' ||
  (select count(*) from information_schema.tables where table_schema='public' and table_name='movimentacoes_estoque') || '|' ||
  (select count(*) from flyway_schema_history where success and version='386')")"
[[ "$schema_contract" == '1|1|1|1' ]] || {
  dev_error 'Schema de estoque ou versão Flyway DEV inesperados.'
  exit 1
}
dev_log 'Tabelas de estoque e Flyway DEV validados; nenhuma migration será executada pelo runner.'

fixture_counts() {
  run_psql -Atc "select
    (select count(*) from produtos where left(codigo_interno,5)='QA35_') || '|' ||
    (select count(*) from estoques s join produtos p on p.id=s.produto_id where left(p.codigo_interno,5)='QA35_') || '|' ||
    (select count(*) from movimentacoes_estoque where left(documento_numero,5)='QA35_')"
}

fixture_before="$(fixture_counts)"
[[ "$fixture_before" == '0|0|0' ]] || {
  dev_error "Marcadores REL-35 preexistentes encontrados ($fixture_before); nenhum registro foi alterado."
  exit 1
}

bash "$SCRIPT_DIR/health.sh" --codex-cloud --saas-only --postgres-ready
dev_ensure_qa_credentials

fixture_created=0
cleanup() {
  local status="$1"
  trap - EXIT
  if (( fixture_created )); then
    run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo35-limpar.sql" >/dev/null || status=1
    fixture_created=0
    local remaining
    remaining="$(fixture_counts)" || status=1
    if [[ -z "${remaining:-}" || "$remaining" != '0|0|0' ]]; then
      dev_error "Limpeza REL-35 deixou resíduos: ${remaining:-desconhecido}."
      status=1
    else
      dev_log 'Limpeza REL-35 verificada: zero produtos, estoques e movimentações QA.'
    fi
  fi
  dev_log_duration 'runner dirigido de Estoque consolidado' "$script_started_at"
  exit "$status"
}
trap 'cleanup $?' EXIT

fixture_started_at=$SECONDS
run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo35-criar.sql"
fixture_created=1
fixture_after="$(fixture_counts)"
[[ "$fixture_after" == '1008|1008|1006' ]] || {
  dev_error "Fixture REL-35 incompleta: $fixture_after."
  exit 1
}
dev_log_duration 'criação da fixture de Estoque consolidado' "$fixture_started_at"

test_started_at=$SECONDS
cd "$DEV_ROOT/FrontEnd"
playwright_args=(
  tests/10-relatorios/central-relatorios/estoque-consolidado.spec.ts
  --project=dev-admin-chromium --reporter=list
)
if [[ -n "${RELATORIO_ESTOQUE_CONSOLIDADO_GREP:-}" ]]; then
  playwright_args+=(--grep "$RELATORIO_ESTOQUE_CONSOLIDADO_GREP")
fi
E2E_ENVIRONMENT=dev E2E_PROFILE=admin dev_yarn playwright test "${playwright_args[@]}"
dev_log_duration 'Playwright dirigido REL-35' "$test_started_at"
