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
  dev_error 'REL-31 só pode executar fixtures no PostgreSQL DEV nerisys.'
  exit 1
}

run_psql() {
  PGPASSWORD="$DATABASE_PASSWORD_DEV" psql --no-password -h 127.0.0.1 -p 5434 \
    -U "$DATABASE_USERNAME_DEV" -d nerisys -X -v ON_ERROR_STOP=1 "$@"
}

schema_contract="$(run_psql -Atc "select
  (select count(*) from information_schema.tables where table_schema='public' and table_name='cotacoes') || '|' ||
  (select count(*) from information_schema.tables where table_schema='public' and table_name='itens_cotacao') || '|' ||
  (select count(*) from information_schema.tables where table_schema='public' and table_name='cotacao_item_fornecedores') || '|' ||
  (select count(*) from flyway_schema_history where success and version='386')")"
[[ "$schema_contract" == '1|1|1|1' ]] || {
  dev_error 'Schema de cotações/fornecedores ou versão Flyway DEV inesperados.'
  exit 1
}
dev_log 'Schema de cotações e Flyway DEV validados; nenhuma migration será executada pelo runner.'

fixture_counts() {
  run_psql -Atc "select
    (select count(*) from fornecedores where nome_fantasia in ('QA31 Fornecedor A','QA31 Fornecedor B')) || '|' ||
    (select count(distinct c.id) from cotacoes c join itens_cotacao i on i.cotacao_id=c.id where position('QA31' in i.descricao)>0) || '|' ||
    (select count(*) from itens_cotacao where position('QA31' in descricao)>0) || '|' ||
    (select count(*) from cotacao_item_fornecedores cf join itens_cotacao i on i.id=cf.item_cotacao_id where position('QA31' in i.descricao)>0)"
}

fixture_before="$(fixture_counts)"
[[ "$fixture_before" == '0|0|0|0' ]] || {
  dev_error "Marcadores REL-31 preexistentes encontrados ($fixture_before); nenhum registro foi alterado."
  exit 1
}

bash "$SCRIPT_DIR/health.sh" --codex-cloud --saas-only --postgres-ready
dev_ensure_qa_credentials

fixture_created=0
cleanup() {
  local status="$1"
  trap - EXIT
  if (( fixture_created )); then
    run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo31-limpar.sql" >/dev/null || status=1
    fixture_created=0
    local remaining
    remaining="$(fixture_counts)" || status=1
    if [[ -z "${remaining:-}" || "$remaining" != '0|0|0|0' ]]; then
      dev_error "Limpeza REL-31 deixou resíduos: ${remaining:-desconhecido}."
      status=1
    else
      dev_log 'Limpeza REL-31 verificada: zero fornecedores, cotações, itens ou vínculos QA.'
    fi
  fi
  dev_log_duration 'runner dirigido do Relatório Cotações' "$script_started_at"
  exit "$status"
}
trap 'cleanup $?' EXIT

fixture_started_at=$SECONDS
run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo31-criar.sql"
fixture_created=1
fixture_after="$(fixture_counts)"
[[ "$fixture_after" == '2|6|1006|2' ]] || {
  dev_error "Fixture REL-31 incompleta: $fixture_after."
  exit 1
}
dev_log_duration 'criação da fixture do Relatório Cotações' "$fixture_started_at"

test_started_at=$SECONDS
cd "$DEV_ROOT/FrontEnd"
playwright_args=(
  tests/10-relatorios/central-relatorios/cotacoes.spec.ts
  --project=dev-admin-chromium --reporter=list
)
if [[ -n "${RELATORIO_COTACOES_GREP:-}" ]]; then
  playwright_args+=(--grep "$RELATORIO_COTACOES_GREP")
fi
E2E_ENVIRONMENT=dev E2E_PROFILE=admin dev_yarn playwright test "${playwright_args[@]}"
dev_log_duration 'Playwright dirigido REL-31' "$test_started_at"
