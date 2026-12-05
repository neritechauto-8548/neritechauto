#!/usr/bin/env bash
set -Eeuo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
DEV_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
integration_only=0
skip_jasper=0
while (($#)); do
  case "$1" in
    --integration-only) integration_only=1 ;;
    --skip-jasper) skip_jasper=1 ;;
    *) echo "Uso: $0 [--integration-only] [--skip-jasper]" >&2; exit 2 ;;
  esac
  shift
done
export DEV_ENV_FILE="$DEV_ROOT/.dev/codex-cloud-runtime.env"
source "$SCRIPT_DIR/common.sh"
dev_use_java21
dev_use_node22
dev_load_env
dev_ensure_codex_postgres
dev_validate_database_target
if [[ "$DEV_DATABASE_MODE" != codex-local || "$DEV_DATABASE_NAME" != nerisys ]]; then
  dev_error "Fixture REL-18 restrita ao PostgreSQL DEV nerisys."
  exit 1
fi
backend_jar="$DEV_ROOT/backend/target/saas-0.0.1-SNAPSHOT.jar"
controller="$DEV_ROOT/backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioVeiculosSemMovimentacaoController.java"
template="$DEV_ROOT/backend/src/main/resources/reports/veiculos_sem_movimentacao.jrxml"
if [[ ! -s "$backend_jar" || "$controller" -nt "$backend_jar" || "$template" -nt "$backend_jar" ]]; then
  if command -v mvn >/dev/null 2>&1 && dev_maven_is_supported "$(command -v mvn)"; then
    maven_bin="$(command -v mvn)"
  elif dev_maven_is_supported "$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"; then
    maven_bin="$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"
  else
    dev_error "Maven 3.9+ necessário para atualizar o backend REL-18."
    exit 1
  fi
  build_started_at=$SECONDS
  "$maven_bin" -q -Dmaven.repo.local="$DEV_RUNTIME_DIR/tools/maven-repository" -f "$DEV_ROOT/backend/pom.xml" -DskipTests package
  dev_log_duration "build incremental do backend REL-18" "$build_started_at"
fi
if (( ! skip_jasper )); then
  if command -v mvn >/dev/null 2>&1 && dev_maven_is_supported "$(command -v mvn)"; then
    maven_bin="$(command -v mvn)"
  elif dev_maven_is_supported "$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"; then
    maven_bin="$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"
  else
    dev_error "Maven 3.9+ necessário para o teste Jasper REL-18."
    exit 1
  fi
  jasper_started_at=$SECONDS
  "$maven_bin" -q -Dmaven.repo.local="$DEV_RUNTIME_DIR/tools/maven-repository" -f "$DEV_ROOT/backend/pom.xml" -Dtest=RelatorioVeiculosSemMovimentacaoJasperTemplateTest test
  dev_log_duration "JUnit Jasper direcionado REL-18" "$jasper_started_at"
fi
run_psql() {
  PGPASSWORD="$DATABASE_PASSWORD_DEV" psql -h 127.0.0.1 -p 5434 -U "$DATABASE_USERNAME_DEV" -d nerisys -X -v ON_ERROR_STOP=1 "$@"
}
marker_count() {
  run_psql -Atc "select
    (select count(*) from cliente where left(nome_completo,5) = 'QA18_' or nome_completo = '=QA18_FORMULA_CLIENTE') +
    (select count(*) from marcas_veiculos where left(nome,5) = 'QA18_') +
    (select count(*) from modelos_veiculos where left(nome,5) = 'QA18_') +
    (select count(*) from veiculos where placa like 'Q18%') +
    (select count(*) from ordens_servico where left(numero_os,6) = 'Q18OS_') +
    (select count(*) from status_os where codigo like 'QA18_OS_%')"
}
before="$(marker_count)"
if [[ "$before" != 0 ]]; then
  dev_error "Marcadores REL-18 residuais encontrados; não removidos automaticamente."
  exit 1
fi
fixture_created=0
cleanup() {
  local status="$1"
  trap - EXIT
  if (( fixture_created )); then
    run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo18-limpar.sql" || status=1
    fixture_created=0
    local remaining
    remaining="$(marker_count)" || status=1
    if [[ -z "$remaining" || "$remaining" != 0 ]]; then
      dev_error "Limpeza REL-18 deixou resíduos: $remaining"
      status=1
    fi
  fi
  exit "$status"
}
trap 'cleanup $?' EXIT
fixture_started_at=$SECONDS
run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo18-criar.sql"
fixture_created=1
dev_log_duration "criação da fixture REL-18" "$fixture_started_at"
grep_report='Relatório Veículos sem movimentação'
if (( integration_only )); then grep_report='Relatório Veículos sem movimentação - período de entrada'; fi
bash "$SCRIPT_DIR/test.sh" --codex-cloud --saas-only --skip-stripe-health --start --grep "$grep_report"
artifacts="$DEV_ROOT/FrontEnd/playwright/artifacts"
pdf="$artifacts/relatorio-veiculos-sem-movimentacao-18.pdf"
pdf_b="$artifacts/relatorio-veiculos-sem-movimentacao-18-empresa-b.pdf"
csv="$artifacts/relatorio-veiculos-sem-movimentacao-18.csv"
counts="$artifacts/relatorio-veiculos-sem-movimentacao-18-counts.json"
[[ -s "$pdf" && -s "$pdf_b" && -s "$csv" && -s "$counts" ]] || { dev_error "Evidências REL-18 incompletas."; exit 1; }
pdf_text="$(pdftotext -layout "$pdf" -)"
expected_old_entry="$(run_psql -Atc "select to_char(current_date - 30, 'DD/MM/YYYY')")"
[[ "$pdf_text" == *"Q18A02"* && "$pdf_text" == *"QA18_CLIENTE_ATIVO"* && "$pdf_text" == *"$expected_old_entry"* \
   && "$pdf_text" != *"Q18A03"* && "$pdf_text" != *"Q18B02"* ]] || {
  dev_error "PDF QA 01 não confirmou período, linhas e isolamento."; exit 1;
}
pdf_b_text="$(pdftotext -layout "$pdf_b" -)"
[[ "$pdf_b_text" == *"Q18B02"* && "$pdf_b_text" != *"Q18A01"* ]] || {
  dev_error "PDF QA 02 não confirmou isolamento."; exit 1;
}
csv_text="$(cat "$csv")"
[[ "$csv_text" == *"'=QA18_FORMULA_CLIENTE"* ]] || { dev_error "CSV não neutralizou valor iniciado por fórmula."; exit 1; }
expected_a="$(run_psql -Atc "select string_agg(placa, ',' order by placa) from veiculos where empresa_id=1 and placa in ('Q18A01','Q18A02','Q18A04','Q18A06','Q18A07','Q18A08')")"
expected_b="$(run_psql -Atc "select string_agg(placa, ',' order by placa) from veiculos where empresa_id=2 and placa='Q18B02'")"
node - "$counts" "$expected_a" "$expected_b" <<'JS'
const fs = require('node:fs');
const [file, expectedA, expectedB] = process.argv.slice(2);
const actual = JSON.parse(fs.readFileSync(file, 'utf8'));
const normalize = (values) => values.slice().sort().join(',');
if (normalize(actual.empresaAPlacas) !== expectedA || normalize(actual.empresaBPlacas) !== expectedB) {
  throw new Error('API x PostgreSQL: QA 01 ' + normalize(actual.empresaAPlacas) + '/' + expectedA
    + '; QA 02 ' + normalize(actual.empresaBPlacas) + '/' + expectedB);
}
console.log('[dev] REL-18 PostgreSQL confirmado: QA 01 ' + expectedA + '; QA 02 ' + expectedB + '.');
JS
pdf_pages="$(pdfinfo "$pdf" | awk '/^Pages:/ { print $2 }')"
[[ "$pdf_pages" -ge 1 ]] || { dev_error "PDF REL-18 sem páginas."; exit 1; }
pdftoppm -f 1 -singlefile -png -scale-to-x 1600 -scale-to-y -1 "$pdf" "$artifacts/relatorio-veiculos-sem-movimentacao-18-pdf-render" >/dev/null 2>&1
dev_log "PDF REL-18 válido: retrato, $pdf_pages página(s), conteúdo, opções e tenant conferidos."
