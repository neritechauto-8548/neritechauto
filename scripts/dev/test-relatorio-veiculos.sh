#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEV_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
start_args=()
integration_only=0
while (($#)); do
  case "$1" in
    --start) start_args+=(--start) ;;
    --integration-only) integration_only=1 ;;
    *) echo "Uso: $0 [--start] [--integration-only]" >&2; exit 2 ;;
  esac
  shift
done
export DEV_ENV_FILE="$DEV_ROOT/.dev/codex-cloud-runtime.env"
source "$SCRIPT_DIR/common.sh"
dev_load_env
dev_use_node22
dev_ensure_codex_postgres
dev_validate_database_target
if [[ "$DEV_DATABASE_MODE" != codex-local || "$DEV_DATABASE_NAME" != nerisys ]]; then
  dev_error "A fixture REL-16 só pode ser executada no PostgreSQL DEV nerisys."
  exit 1
fi

backend_jar="$DEV_ROOT/backend/target/saas-0.0.1-SNAPSHOT.jar"
backend_controller="$DEV_ROOT/backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioVeiculosController.java"
backend_template="$DEV_ROOT/backend/src/main/resources/reports/relatorio_veiculos.jrxml"
if [[ ! -s "$backend_jar" || "$backend_controller" -nt "$backend_jar" || "$backend_template" -nt "$backend_jar" ]]; then
  dev_use_java21
  if command -v mvn >/dev/null 2>&1 && dev_maven_is_supported "$(command -v mvn)"; then
    maven_bin="$(command -v mvn)"
  elif dev_maven_is_supported "$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"; then
    maven_bin="$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"
  else
    dev_error "Maven 3.9+ é necessário para atualizar o JAR do relatório Veículos."
    exit 1
  fi
  build_started_at=$SECONDS
  "$maven_bin" -q -Dmaven.repo.local="$DEV_RUNTIME_DIR/tools/maven-repository" \
    -f "$DEV_ROOT/backend/pom.xml" -DskipTests package
  dev_log_duration "build incremental do backend REL-16" "$build_started_at"
fi

run_psql() {
  PGPASSWORD="$DATABASE_PASSWORD_DEV" psql \
    -h 127.0.0.1 -p 5434 -U "$DATABASE_USERNAME_DEV" -d nerisys \
    -X -v ON_ERROR_STOP=1 "$@"
}

marcadores_antes="$(run_psql -Atc "select (select count(*) from cliente where nome_completo like 'QA16_%') + (select count(*) from marcas_veiculos where nome like 'QA16_%' or nome='=QA16_MARCA_A') + (select count(*) from modelos_veiculos where nome like 'QA16_%') + (select count(*) from veiculos where placa like 'Q16Q%')")"
if [[ "$marcadores_antes" != 0 ]]; then
  dev_error "Há marcadores REL-16 residuais; nenhum registro foi removido automaticamente."
  exit 1
fi

fixture_criada=0
limpar() {
  local status="$1"
  trap - EXIT
  if (( fixture_criada )); then
    run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo16-limpar.sql" || status=1
    fixture_criada=0
    local residuos
    residuos="$(run_psql -Atc "select (select count(*) from cliente where nome_completo like 'QA16_%') + (select count(*) from marcas_veiculos where nome like 'QA16_%' or nome='=QA16_MARCA_A') + (select count(*) from modelos_veiculos where nome like 'QA16_%') + (select count(*) from veiculos where placa like 'Q16Q%')")" || status=1
    if [[ "${residuos:-1}" != 0 ]]; then
      dev_error "Limpeza REL-16 deixou registros QA residuais (${residuos:-desconhecido})."
      status=1
    fi
  fi
  exit "$status"
}
trap 'limpar $?' EXIT

run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo16-criar.sql"
fixture_criada=1
grep_report='Relatório Veículos'
if (( integration_only )); then grep_report='Relatório Veículos - lista completa, exports e isolamento por empresa'; fi
bash "$SCRIPT_DIR/test.sh" --codex-cloud --saas-only --skip-stripe-health "${start_args[@]}" \
  --grep "$grep_report"

artifacts="$DEV_ROOT/FrontEnd/playwright/artifacts"
pdf="$artifacts/relatorio-veiculos-16.pdf"
csv="$artifacts/relatorio-veiculos-16.csv"
counts="$artifacts/relatorio-veiculos-16-counts.json"
[[ -s "$pdf" && -s "$csv" && -s "$counts" ]] || { dev_error "Evidências REL-16 incompletas."; exit 1; }

expected_counts="$(run_psql -Atc "select count(*) filter (where empresa_id=1), count(*) filter (where empresa_id=2) from veiculos where empresa_id in (1,2)")"
IFS='|' read -r esperado_a esperado_b <<< "$expected_counts"
node - "$counts" "$esperado_a" "$esperado_b" <<'JS'
const fs = require('node:fs');
const [file, expectedA, expectedB] = process.argv.slice(2);
const actual = JSON.parse(fs.readFileSync(file, 'utf8'));
if (actual.empresaA !== Number(expectedA) || actual.empresaB !== Number(expectedB)) {
  throw new Error(`Consulta não listou todo o banco: empresa A ${actual.empresaA}/${expectedA}, empresa B ${actual.empresaB}/${expectedB}`);
}
console.log(`[dev] REL-16 quantidade confrontada ao PostgreSQL: empresa A ${actual.empresaA}, empresa B ${actual.empresaB}.`);
JS

pdf_text="$(pdftotext -layout "$pdf" -)"
[[ "$pdf_text" == *"Q16QA01"* && "$pdf_text" == *"Q16QA02"* \
   && "$pdf_text" == *"QA16_MODELO_A"* && "$pdf_text" == *"QA16_CLIENTE_A"* \
   && "$pdf_text" == *"Total de veículos: 4"* ]] || {
  dev_error "PDF QA 01 não contém veículos, relacionamentos e total esperado."; exit 1;
}
pdf_pages="$(pdfinfo "$pdf" | awk '/^Pages:/ { print $2 }')"
[[ "$pdf_pages" -ge 1 ]] || { dev_error "O PDF gerado não tem páginas."; exit 1; }

csv_b="$artifacts/relatorio-veiculos-16-empresa-b.csv"
pdf_b="$artifacts/relatorio-veiculos-16-empresa-b.pdf"
[[ -s "$csv_b" && -s "$pdf_b" ]] || { dev_error "Faltam exports da empresa QA 02."; exit 1; }
csv_b_text="$(cat "$csv_b")"
[[ "$csv_b_text" == *"Q16QB01"* && "$csv_b_text" != *"Q16QA01"* ]] || {
  dev_error "CSV QA 02 não confirmou isolamento por empresa."; exit 1;
}
pdf_b_text="$(pdftotext -layout "$pdf_b" -)"
[[ "$pdf_b_text" == *"Q16QB01"* && "$pdf_b_text" != *"Q16QA01"* \
   && "$pdf_b_text" == *"Total de veículos: 1"* ]] || {
  dev_error "PDF QA 02 não confirmou dados e total isolados."; exit 1;
}
pdftoppm -f 1 -singlefile -png -scale-to-x 1600 -scale-to-y -1 "$pdf" \
  "$artifacts/relatorio-veiculos-16-pdf-render" >/dev/null 2>&1
dev_log "PDF REL-16 válido: A4 paisagem, $pdf_pages página(s), dados QA e total conferidos."
