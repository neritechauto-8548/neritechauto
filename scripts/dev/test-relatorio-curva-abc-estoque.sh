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
  dev_error 'REL-33 só pode executar fixtures no PostgreSQL DEV nerisys.'
  exit 1
}

run_psql() {
  PGPASSWORD="$DATABASE_PASSWORD_DEV" psql --no-password -h 127.0.0.1 -p 5434 \
    -U "$DATABASE_USERNAME_DEV" -d nerisys -X -v ON_ERROR_STOP=1 "$@"
}

schema_contract="$(run_psql -Atc "select
  (select count(*) from information_schema.tables where table_schema='public' and table_name='movimentacoes_estoque') || '|' ||
  (select count(*) from information_schema.tables where table_schema='public' and table_name='itens_os_produtos') || '|' ||
  (select count(*) from information_schema.tables where table_schema='public' and table_name='itens_os_servicos') || '|' ||
  (select count(*) from flyway_schema_history where success and version='386')")"
[[ "$schema_contract" == '1|1|1|1' ]] || {
  dev_error 'Schema de estoque/O.S. ou versão Flyway DEV inesperados.'
  exit 1
}
dev_log 'Tabelas de estoque/O.S. e Flyway DEV validados; nenhuma migration será executada pelo runner.'

fixture_counts() {
  run_psql -Atc "select
    (select count(*) from grupos_pecas where left(descricao, 5) = 'QA33_') || '|' ||
    (select count(*) from produtos where left(codigo_interno, 5) = 'QA33_') || '|' ||
    (select count(*) from movimentacoes_estoque where left(documento_numero, 5) = 'QA33_') || '|' ||
    (select count(*) from ordens_servico where left(numero_os, 5) = 'QA33_') || '|' ||
    (select count(*) from itens_os_produtos i join ordens_servico os on os.id=i.ordem_servico_id where left(os.numero_os, 5) = 'QA33_') || '|' ||
    (select count(*) from itens_os_servicos i join ordens_servico os on os.id=i.ordem_servico_id where left(os.numero_os, 5) = 'QA33_') || '|' ||
    (select count(*) from cliente where left(nome_completo, 5) = 'QA33_')"
}

fixture_before="$(fixture_counts)"
[[ "$fixture_before" == '0|0|0|0|0|0|0' ]] || {
  dev_error "Marcadores REL-33 preexistentes encontrados ($fixture_before); nenhum registro foi alterado."
  exit 1
}

bash "$SCRIPT_DIR/health.sh" --codex-cloud --saas-only --postgres-ready
dev_ensure_qa_credentials

fixture_created=0
cleanup() {
  local status="$1"
  trap - EXIT
  if (( fixture_created )); then
    run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo33-limpar.sql" >/dev/null || status=1
    fixture_created=0
    local remaining
    remaining="$(fixture_counts)" || status=1
    if [[ -z "${remaining:-}" || "$remaining" != '0|0|0|0|0|0|0' ]]; then
      dev_error "Limpeza REL-33 deixou resíduos: ${remaining:-desconhecido}."
      status=1
    else
      dev_log 'Limpeza REL-33 verificada: zero grupos, produtos, movimentos, O.S., itens e clientes QA.'
    fi
  fi
  dev_log_duration 'runner dirigido da Curva ABC de estoque' "$script_started_at"
  exit "$status"
}
trap 'cleanup $?' EXIT

fixture_started_at=$SECONDS
run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo33-criar.sql"
fixture_created=1
fixture_after="$(fixture_counts)"
[[ "$fixture_after" == '1|1005|1006|4|4|4|4' ]] || {
  dev_error "Fixture REL-33 incompleta: $fixture_after."
  exit 1
}
dev_log_duration 'criação da fixture da Curva ABC de estoque' "$fixture_started_at"

test_started_at=$SECONDS
cd "$DEV_ROOT/FrontEnd"
playwright_args=(
  tests/10-relatorios/central-relatorios/curva-abc-estoque.spec.ts
  --project=dev-admin-chromium --reporter=list
)
if [[ -n "${RELATORIO_CURVA_ABC_ESTOQUE_GREP:-}" ]]; then
  playwright_args+=(--grep "$RELATORIO_CURVA_ABC_ESTOQUE_GREP")
fi
E2E_ENVIRONMENT=dev E2E_PROFILE=admin dev_yarn playwright test "${playwright_args[@]}"
dev_log_duration 'Playwright dirigido REL-33' "$test_started_at"
