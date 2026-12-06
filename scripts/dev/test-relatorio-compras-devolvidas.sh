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
  dev_error 'REL-30 só pode executar fixtures no PostgreSQL DEV nerisys.'
  exit 1
}

run_psql() {
  PGPASSWORD="$DATABASE_PASSWORD_DEV" psql --no-password -h 127.0.0.1 -p 5434 \
    -U "$DATABASE_USERNAME_DEV" -d nerisys -X -v ON_ERROR_STOP=1 "$@"
}

schema_contract="$(run_psql -Atc "select
  (select count(*) from information_schema.tables where table_schema='public' and table_name='itens_devolvidos_fornecedor') || '|' ||
  (select count(*) from information_schema.tables where table_schema='public' and table_name='creditos_fornecedor') || '|' ||
  (select count(*) from flyway_schema_history where success and version='386')")"
[[ "$schema_contract" == '1|1|1' ]] || {
  dev_error 'Schema de devoluções/créditos ou versão Flyway DEV inesperados.'
  exit 1
}
dev_log 'Schema de compras devolvidas e Flyway DEV validados; nenhuma migration será executada pelo runner.'

fixture_counts() {
  run_psql -Atc "select
    (select count(*) from fornecedores where nome_fantasia in ('QA30 Fornecedor A','QA30 Fornecedor B')) || '|' ||
    (select count(*) from produtos where codigo_interno in ('QA30_PROD_A','QA30_PROD_B','QA30_PROD_PERF')) || '|' ||
    (select count(*) from pedidos_fornecedor where empresa_id in (1,2) and numero_pedido between 900030 and 900033 and responsavel='QA30') || '|' ||
    (select count(*) from itens_devolvidos_fornecedor d join pedidos_fornecedor p on p.id=d.pedido_id where p.empresa_id in (1,2) and p.numero_pedido between 900030 and 900033 and p.responsavel='QA30') || '|' ||
    (select count(*) from creditos_fornecedor c join pedidos_fornecedor p on p.id=c.pedido_id where p.empresa_id in (1,2) and p.numero_pedido between 900030 and 900033 and p.responsavel='QA30' and left(c.numero_documento,5)='QA30_')"
}

fixture_before="$(fixture_counts)"
[[ "$fixture_before" == '0|0|0|0|0' ]] || {
  dev_error "Marcadores REL-30 preexistentes encontrados ($fixture_before); nenhum registro foi alterado."
  exit 1
}

bash "$SCRIPT_DIR/health.sh" --codex-cloud --saas-only --postgres-ready
dev_ensure_qa_credentials

fixture_created=0
cleanup() {
  local status="$1"
  trap - EXIT
  if (( fixture_created )); then
    run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo30-limpar.sql" >/dev/null || status=1
    fixture_created=0
    local remaining
    remaining="$(fixture_counts)" || status=1
    if [[ -z "${remaining:-}" || "$remaining" != '0|0|0|0|0' ]]; then
      dev_error "Limpeza REL-30 deixou resíduos: ${remaining:-desconhecido}."
      status=1
    else
      dev_log 'Limpeza REL-30 verificada: zero fornecedores, produtos, pedidos, devoluções ou créditos QA.'
    fi
  fi
  dev_log_duration 'runner dirigido do Relatório Compras devolvidas' "$script_started_at"
  exit "$status"
}
trap 'cleanup $?' EXIT

fixture_started_at=$SECONDS
run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo30-criar.sql"
fixture_created=1
fixture_after="$(fixture_counts)"
[[ "$fixture_after" == '2|3|4|1004|4' ]] || {
  dev_error "Fixture REL-30 incompleta: $fixture_after."
  exit 1
}
dev_log_duration 'criação da fixture do Relatório Compras devolvidas' "$fixture_started_at"

test_started_at=$SECONDS
cd "$DEV_ROOT/FrontEnd"
playwright_args=(
  tests/10-relatorios/central-relatorios/compras-devolvidas.spec.ts
  --project=dev-admin-chromium --reporter=list
)
if [[ -n "${RELATORIO_COMPRAS_DEVOLVIDAS_GREP:-}" ]]; then
  playwright_args+=(--grep "$RELATORIO_COMPRAS_DEVOLVIDAS_GREP")
fi
E2E_ENVIRONMENT=dev E2E_PROFILE=admin dev_yarn playwright test "${playwright_args[@]}"
dev_log_duration 'Playwright dirigido REL-30' "$test_started_at"
