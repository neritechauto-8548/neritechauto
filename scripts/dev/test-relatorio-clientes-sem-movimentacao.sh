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
dev_use_node22
dev_ensure_codex_postgres
dev_validate_database_target
if [[ "$DEV_DATABASE_MODE" != codex-local || "$DEV_DATABASE_NAME" != nerisys ]]; then
  dev_error "A fixture REL-15 só pode ser executada no PostgreSQL DEV nerisys."
  exit 1
fi

run_psql() {
  PGPASSWORD="$DATABASE_PASSWORD_DEV" psql \
    -h 127.0.0.1 -p 5434 -U "$DATABASE_USERNAME_DEV" -d nerisys \
    -X -v ON_ERROR_STOP=1 "$@"
}

marcadores_antes="$(run_psql -Atc "select (select count(*) from cliente where left(nome_completo,5)='QA15_' or nome_completo='=1+1 QA15_CLIENTE_FORMULA') + (select count(*) from ordens_servico where left(numero_os,5)='QA15_') + (select count(*) from status_os where codigo in ('QA_OS_ABERTO_15','QA_OS_FECHADO_15','QA_OS_CANCELADO_15','QA_OS_ABERTO_15_B'))")"
if [[ "$marcadores_antes" != 0 ]]; then
  dev_error "Há marcadores REL-15 residuais; nenhum registro foi removido automaticamente."
  exit 1
fi

fixture_criada=0
limpar() {
  local status="$1"
  trap - EXIT
  if (( fixture_criada )); then
    run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo15-limpar.sql" || status=1
    fixture_criada=0
  fi
  exit "$status"
}
trap 'limpar $?' EXIT

run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo15-criar.sql"
fixture_criada=1
bash "$SCRIPT_DIR/test.sh" --codex-cloud --saas-only --skip-stripe-health "${start_args[@]}" \
  --grep 'Relatório Clientes sem movimentação'

pdf="$DEV_ROOT/FrontEnd/playwright/artifacts/clientes-sem-movimentacao-15.pdf"
[[ -s "$pdf" ]] || { dev_error "O teste não gerou o PDF esperado."; exit 1; }
pdf_text="$(pdftotext -layout "$pdf" -)"
[[ "$pdf_text" == *"QA15_CLIENTE_FORMULA"* && "$pdf_text" == *"Total de clientes:"* ]] || {
  dev_error "O PDF não contém a fixture QA15 e o total do relatório."; exit 1;
}
pdf_pages="$(pdfinfo "$pdf" | awk '/^Pages:/ { print $2 }')"
[[ "$pdf_pages" -ge 1 ]] || { dev_error "O PDF gerado não tem páginas."; exit 1; }
csv_b="$DEV_ROOT/FrontEnd/playwright/artifacts/clientes-sem-movimentacao-15-empresa-b.csv"
[[ -s "$csv_b" ]] || { dev_error "O E2E não gerou o CSV da empresa QA 02."; exit 1; }
csv_b_text="$(cat "$csv_b")"
[[ "$csv_b_text" == *"QA15_CLIENTE_TENANT_02"* && "$csv_b_text" != *"QA15_OS_ABERTA"* ]] || {
  dev_error "O CSV da empresa QA 02 não confirmou o marcador próprio e a ausência do marcador QA 01."; exit 1;
}
pdf_b="$DEV_ROOT/FrontEnd/playwright/artifacts/clientes-sem-movimentacao-15-empresa-b.pdf"
[[ -s "$pdf_b" ]] || { dev_error "O E2E não gerou o PDF da empresa QA 02."; exit 1; }
pdf_b_text="$(pdftotext -layout "$pdf_b" -)"
[[ "$pdf_b_text" == *"QA15_CLIENTE_TENANT_02"* && "$pdf_b_text" != *"QA15_OS_ABERTA"* ]] || {
  dev_error "O PDF da empresa QA 02 não confirmou o marcador próprio e a ausência do marcador QA 01."; exit 1;
}
pdftoppm -f 1 -singlefile -png -scale-to-x 1600 -scale-to-y -1 "$pdf" \
  "$DEV_ROOT/FrontEnd/playwright/artifacts/clientes-sem-movimentacao-15-pdf-render" >/dev/null 2>&1
dev_log "PDF REL-15 extraído e renderizado: fixture, total, $pdf_pages página(s)."
