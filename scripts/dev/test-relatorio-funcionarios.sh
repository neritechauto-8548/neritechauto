#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
DEV_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
skip_jasper=0
while (($#)); do
  case "$1" in
    --skip-jasper) skip_jasper=1 ;;
    *) echo "Uso: $0 [--skip-jasper]" >&2; exit 2 ;;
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
  dev_error "A fixture REL-19 só pode ser executada no PostgreSQL DEV nerisys."
  exit 1
fi

backend_jar="$DEV_ROOT/backend/target/saas-0.0.1-SNAPSHOT.jar"
controller="$DEV_ROOT/backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioFuncionariosController.java"
template="$DEV_ROOT/backend/src/main/resources/reports/relatorio_funcionarios.jrxml"
test_file="$DEV_ROOT/backend/src/test/java/com/neritech/saas/relatorios/RelatorioFuncionariosJasperTemplateTest.java"
if [[ ! -s "$backend_jar" || "$controller" -nt "$backend_jar" || "$template" -nt "$backend_jar" ]]; then
  if command -v mvn >/dev/null 2>&1 && dev_maven_is_supported "$(command -v mvn)"; then
    maven_bin="$(command -v mvn)"
  elif dev_maven_is_supported "$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"; then
    maven_bin="$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"
  else
    dev_error "Maven 3.9+ necessário para atualizar o backend REL-19."
    exit 1
  fi
  build_started_at=$SECONDS
  "$maven_bin" -q -Dmaven.repo.local="$DEV_RUNTIME_DIR/tools/maven-repository" \
    -f "$DEV_ROOT/backend/pom.xml" -DskipTests package
  dev_log_duration "build incremental do backend REL-19" "$build_started_at"
fi

if command -v mvn >/dev/null 2>&1 && dev_maven_is_supported "$(command -v mvn)"; then
  maven_bin="$(command -v mvn)"
elif dev_maven_is_supported "$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"; then
  maven_bin="$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"
else
  dev_error "Maven 3.9+ necessário para o teste Jasper REL-19."
  exit 1
fi
if (( ! skip_jasper )); then
  jasper_started_at=$SECONDS
  "$maven_bin" -q -Dmaven.repo.local="$DEV_RUNTIME_DIR/tools/maven-repository" \
    -f "$DEV_ROOT/backend/pom.xml" -Dtest=RelatorioFuncionariosJasperTemplateTest test
  dev_log_duration "JUnit Jasper direcionado REL-19" "$jasper_started_at"
fi

run_psql() {
  PGPASSWORD="$DATABASE_PASSWORD_DEV" psql -h 127.0.0.1 -p 5434 -U "$DATABASE_USERNAME_DEV" \
    -d nerisys -X -v ON_ERROR_STOP=1 "$@"
}

marker_count() {
  run_psql -Atc "select
    (select count(*) from funcionarios where matricula like 'Q19\\_%' escape '\\') +
    (select count(*) from cargos where left(nome, 4) = 'QA19') +
    (select count(*) from departamentos_contabio where codigo like 'QA19\\_%' escape '\\')"
}

before="$(marker_count)"
if [[ "$before" != 0 ]]; then
  dev_error "Marcadores REL-19 residuais encontrados; não foram removidos automaticamente."
  exit 1
fi

fixture_created=0
cleanup() {
  local status="$1"
  trap - EXIT
  if (( fixture_created )); then
    run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo19-limpar.sql" || status=1
    fixture_created=0
    local remaining
    remaining="$(marker_count)" || status=1
    if [[ -z "${remaining:-}" || "$remaining" != 0 ]]; then
      dev_error "Limpeza REL-19 deixou resíduos: ${remaining:-desconhecido}."
      status=1
    fi
  fi
  exit "$status"
}
trap 'cleanup $?' EXIT

fixture_started_at=$SECONDS
run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo19-criar.sql"
fixture_created=1
dev_log_duration "criação da fixture REL-19" "$fixture_started_at"

bash "$SCRIPT_DIR/test.sh" --codex-cloud --saas-only --skip-stripe-health --start \
  --grep 'Relatório Funcionários - filtros de negócio'

artifacts="$DEV_ROOT/FrontEnd/playwright/artifacts"
pdf="$artifacts/relatorio-funcionarios-19.pdf"
pdf_b="$artifacts/relatorio-funcionarios-19-empresa-b.pdf"
csv="$artifacts/relatorio-funcionarios-19.csv"
counts="$artifacts/relatorio-funcionarios-19-counts.json"
[[ -s "$pdf" && -s "$pdf_b" && -s "$csv" && -s "$counts" ]] || { dev_error "Evidências REL-19 incompletas."; exit 1; }

pdf_text="$(pdftotext -layout "$pdf" -)"
[[ "$pdf_text" == *"NERITECH QA 01"* \
   && "$pdf_text" == *"QA19_FUNCIONARIO_DEZEMBRO"* \
   && "$pdf_text" == *"=1+1 QA19_FORMULA"* \
   && "$pdf_text" != *"QA19_FUNCIONARIO_EMPRESA_B"* ]] || {
  dev_error "PDF REL-19 não confirmou empresa, dados ou isolamento."; exit 1;
}
pdf_b_text="$(pdftotext -layout "$pdf_b" -)"
[[ "$pdf_b_text" == *"QA19_FUNCIONARIO_EMPRESA_B"* \
   && "$pdf_b_text" != *"QA19_FUNCIONARIO_DEZEMBRO"* ]] || {
  dev_error "PDF REL-19 da empresa B não confirmou isolamento."; exit 1;
}
grep -Fq "'=1+1 QA19_FORMULA" "$csv" || { dev_error "CSV REL-19 não neutralizou fórmula."; exit 1; }

expected_a="$(run_psql -Atc "select string_agg(matricula, ',' order by matricula) from funcionarios where empresa_id=1 and matricula like 'Q19\\_A\\_%' escape '\\'")"
expected_b="$(run_psql -Atc "select string_agg(matricula, ',' order by matricula) from funcionarios where empresa_id=2 and matricula='Q19_B_UNICO'")"
node - "$counts" "$expected_a" "$expected_b" <<'JS'
const fs = require('node:fs');
const [file, expectedA, expectedB] = process.argv.slice(2);
const actual = JSON.parse(fs.readFileSync(file, 'utf8'));
const normalize = values => values.slice().sort().join(',');
if (normalize(actual.empresaA) !== expectedA || normalize(actual.empresaB) !== expectedB) {
  throw new Error('API x PostgreSQL: QA 01 ' + normalize(actual.empresaA) + '/' + expectedA
    + '; QA 02 ' + normalize(actual.empresaB) + '/' + expectedB);
}
console.log('[dev] REL-19 PostgreSQL confirmado: QA 01 ' + expectedA + '; QA 02 ' + expectedB + '.');
JS

pages="$(pdfinfo "$pdf" | awk '/^Pages:/ { print $2 }')"
[[ "$pages" -ge 1 ]] || { dev_error "PDF REL-19 sem páginas."; exit 1; }
pdftoppm -f 1 -singlefile -png -scale-to-x 1600 -scale-to-y -1 "$pdf" \
  "$artifacts/relatorio-funcionarios-19-pdf-render" >/dev/null 2>&1
dev_log "PDF REL-19 válido: $pages página(s), empresa, conteúdo, CSV e tenant conferidos."
