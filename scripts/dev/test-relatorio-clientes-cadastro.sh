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

marcador_existente="$(run_psql -Atc "select count(*) from cliente where nome_completo in ('=1+1 QA14_CLIENTE_FORMULA','QA14_CLIENTE_MAIO','QA14_CLIENTE_JANEIRO','QA14_CLIENTE_DEZEMBRO','QA14_CLIENTE_ANO_ATUAL','QA14_EMPRESA_BLOQUEADA','QA14_CLIENTE_TENANT_02')")"
if [[ "$marcador_existente" != 0 ]]; then
  dev_error "Há marcadores REL-14 residuais; nenhum registro foi removido automaticamente."
  exit 1
fi

fixture_created=0
cleanup() {
  local status="$1"
  trap - EXIT
  if (( fixture_created )); then
    run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo14-limpar.sql" || status=1
    fixture_created=0
  fi
  exit "$status"
}
trap 'cleanup $?' EXIT

run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo14-criar.sql"
fixture_created=1
bash "$SCRIPT_DIR/test.sh" --codex-cloud --saas-only --skip-stripe-health "${start_args[@]}" \
  --grep 'Relatório Clientes - Cadastro'

pdf="$DEV_ROOT/FrontEnd/playwright/artifacts/clientes-cadastro-14.pdf"
[[ -s "$pdf" ]] || { dev_error "O teste não gerou o PDF de clientes esperado."; exit 1; }
pdf_text="$(pdftotext -layout "$pdf" -)"
[[ "$pdf_text" == *"QA14_CLIENTE_FORMULA"* && "$pdf_text" == *"Total de clientes: 1"* ]] || {
  dev_error "O PDF de clientes não contém o cliente sintético e o total esperados."; exit 1;
}
pdf_pages="$(pdfinfo "$pdf" | awk '/^Pages:/ { print $2 }')"
[[ "$pdf_pages" == 1 ]] || { dev_error "O PDF de clientes deveria ter uma página; páginas=$pdf_pages."; exit 1; }
pdftoppm -f 1 -singlefile -png -scale-to-x 1600 -scale-to-y -1 "$pdf" \
  "$DEV_ROOT/FrontEnd/playwright/artifacts/clientes-cadastro-14-pdf-render" >/dev/null 2>&1
dev_log "PDF de clientes extraído e renderizado: uma página, cliente QA sintético e total conferidos."
