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
  dev_error 'REL-29 só pode executar fixtures no PostgreSQL DEV nerisys.'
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
  dev_error 'Schema ou versão Flyway DEV inesperados para compras.'
  exit 1
}
dev_log 'Schema de compras e Flyway DEV validados; nenhuma migration será executada pelo runner.'

marker_count() {
  run_psql -Atc "select
    (select count(*) from lancamentos_compra where numero_documento like 'QA29_DOC_%') +
    (select count(*) from itens_lancamento_compra i join lancamentos_compra c on c.id=i.lancamento_id where c.numero_documento like 'QA29_DOC_%') +
    (select count(*) from produtos where codigo_interno='QA29_INSUMO') +
    (select count(*) from fornecedores where nome_fantasia='QA29 Fornecedor Alfa' and empresa_id=1)"
}

performance_marker_count() {
  run_psql -Atc "select
    (select count(*) from lancamentos_compra where numero_documento like 'QA29-PERF-%') +
    (select count(*) from itens_lancamento_compra i join lancamentos_compra c on c.id=i.lancamento_id where c.numero_documento like 'QA29-PERF-%')"
}

before="$(marker_count)"
[[ "$before" == 0 ]] || {
  dev_error 'Marcadores REL-29 preexistentes encontrados; nenhum registro foi alterado.'
  exit 1
}
performance_before="$(performance_marker_count)"
[[ "$performance_before" == 0 ]] || {
  dev_error 'Marcadores de performance REL-29 preexistentes encontrados; nenhum registro foi alterado.'
  exit 1
}

bash "$SCRIPT_DIR/health.sh" --codex-cloud --saas-only --postgres-ready
dev_ensure_qa_credentials

fixture_created=0
performance_fixture_created=0
cleanup() {
  local status="$1"
  trap - EXIT
  if (( performance_fixture_created )); then
    run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo29-performance-limpar.sql" >/dev/null || status=1
    performance_fixture_created=0
    local remaining_performance
    remaining_performance="$(performance_marker_count)" || status=1
    if [[ -z "${remaining_performance:-}" || "$remaining_performance" != 0 ]]; then
      dev_error "Limpeza da massa de performance REL-29 deixou resíduos: ${remaining_performance:-desconhecido}."
      status=1
    else
      dev_log 'Limpeza da massa de performance REL-29 verificada: zero compras e itens QA.'
    fi
  fi
  if (( fixture_created )); then
    run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo29-limpar.sql" >/dev/null || status=1
    fixture_created=0
    local remaining
    remaining="$(marker_count)" || status=1
    if [[ -z "${remaining:-}" || "$remaining" != 0 ]]; then
      dev_error "Limpeza REL-29 deixou resíduos: ${remaining:-desconhecido}."
      status=1
    else
      dev_log 'Limpeza REL-29 verificada: zero compras, itens, produtos ou fornecedores QA.'
    fi
  fi
  dev_log_duration 'runner dirigido do Relatório Compras' "$script_started_at"
  exit "$status"
}
trap 'cleanup $?' EXIT

fixture_started_at=$SECONDS
run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo29-criar.sql"
fixture_created=1
created="$(marker_count)"
[[ "$created" == 9 ]] || { dev_error "Fixture REL-29 incompleta: ${created:-desconhecido} marcadores."; exit 1; }
dev_log_duration 'criação da fixture REL-29' "$fixture_started_at"

if [[ "${RELATORIO_COMPRAS_PERFORMANCE:-0}" == 1 ]]; then
  performance_fixture_started_at=$SECONDS
  run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo29-performance-criar.sql"
  performance_fixture_created=1
  performance_created="$(performance_marker_count)"
  [[ "$performance_created" == 2220 ]] || {
    dev_error "Massa de performance REL-29 incompleta: ${performance_created:-desconhecido} marcadores."
    exit 1
  }
  dev_log_duration 'criação de 1.110 compras para o teste de performance REL-29' "$performance_fixture_started_at"
fi

test_started_at=$SECONDS
cd "$DEV_ROOT/FrontEnd"
playwright_grep="${RELATORIO_COMPRAS_GREP:-Relatório Compras}"
E2E_ENVIRONMENT=dev E2E_PROFILE=admin dev_yarn playwright test \
  tests/10-relatorios/central-relatorios/compras.spec.ts \
  --project=dev-admin-chromium --grep "$playwright_grep" --reporter=list
dev_log_duration 'Playwright dirigido REL-29' "$test_started_at"
