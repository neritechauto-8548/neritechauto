#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEV_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
export DEV_ENV_FILE="$DEV_ROOT/.dev/codex-cloud-runtime.env"
source "$SCRIPT_DIR/common.sh"
dev_use_java21
dev_use_node22
dev_load_env
dev_ensure_codex_postgres
dev_validate_database_target
[[ "$DEV_DATABASE_MODE" == codex-local && "$DEV_DATABASE_NAME" == nerisys ]] || {
  dev_error "REL-22 só pode executar fixtures no PostgreSQL DEV nerisys."
  exit 1
}

if command -v mvn >/dev/null 2>&1 && dev_maven_is_supported "$(command -v mvn)"; then
  maven_bin="$(command -v mvn)"
elif dev_maven_is_supported "$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"; then
  maven_bin="$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"
else
  dev_error "Maven 3.9+ necessário para os testes direcionados REL-22."
  exit 1
fi

controller="$DEV_ROOT/backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioComissaoFuncionarioController.java"
template="$DEV_ROOT/backend/src/main/resources/reports/comissao_funcionario.jrxml"
test_file="$DEV_ROOT/backend/src/test/java/com/neritech/saas/relatorios/RelatorioComissaoFuncionarioJasperTemplateTest.java"
backend_jar="$DEV_ROOT/backend/target/saas-0.0.1-SNAPSHOT.jar"
junit_report="$DEV_ROOT/backend/target/surefire-reports/TEST-com.neritech.saas.relatorios.RelatorioComissaoFuncionarioJasperTemplateTest.xml"

build_started_at=$SECONDS
junit_package_exit=0
"$maven_bin" -q -Dmaven.repo.local="$DEV_RUNTIME_DIR/tools/maven-repository" \
  -f "$DEV_ROOT/backend/pom.xml" -Dtest=RelatorioComissaoFuncionarioJasperTemplateTest package \
  || junit_package_exit=$?
dev_log_duration "JUnit Jasper e build incremental backend REL-22" "$build_started_at"
read -r junit_tests junit_failures junit_errors < <(python3 - "$junit_report" <<'PY'
import sys
import xml.etree.ElementTree as ET
try:
    root = ET.parse(sys.argv[1]).getroot()
    tests = int(root.attrib.get("tests", "0"))
    failures = int(root.attrib.get("failures", "0"))
    errors = int(root.attrib.get("errors", "0"))
except (OSError, ET.ParseError):
    tests, failures, errors = 0, 0, 1
print(tests, failures, errors)
PY
)
junit_status=0
if [[ "$junit_package_exit" == 0 && "$junit_tests" == 2 && "$junit_failures" == 0 && "$junit_errors" == 0 ]]; then
  dev_log "JUnit Jasper REL-22: 2 aprovados, 0 falhos."
else
  junit_status=1
  dev_error "JUnit Jasper REL-22: $junit_tests testes, $junit_failures falhas, $junit_errors erros; execução continuará para os controles independentes."
  if [[ "$junit_package_exit" != 0 ]]; then
    build_started_at=$SECONDS
    "$maven_bin" -q -Dmaven.repo.local="$DEV_RUNTIME_DIR/tools/maven-repository" \
      -f "$DEV_ROOT/backend/pom.xml" -DskipTests package
    dev_log_duration "Build backend REL-22 preservando o resultado JUnit" "$build_started_at"
  fi
fi
[[ -s "$backend_jar" && ! "$controller" -nt "$backend_jar" && ! "$template" -nt "$backend_jar" ]] || {
  dev_error "O jar backend não incorporou as fontes REL-22 compiladas."
  exit 1
}

if [[ "$controller" -nt "$DEV_RUNTIME_DIR/backend.started" || "$template" -nt "$DEV_RUNTIME_DIR/backend.started" ]]; then
  pid_file="$DEV_RUNTIME_DIR/backend.pid"
  [[ -s "$pid_file" ]] || { dev_error "Backend REL-22 mudou, mas não há PID DEV gerenciado para recarga segura."; exit 1; }
  pid="$(<"$pid_file")"
  [[ "$pid" =~ ^[0-9]+$ && -r "/proc/$pid/cmdline" ]] || {
    dev_error "PID de backend não pode ser confirmado; nenhum processo foi encerrado."
    exit 1
  }
  args="$(tr '\0' ' ' < "/proc/$pid/cmdline")"
  [[ "$args" == *"$backend_jar"* && "$args" == *"--spring.profiles.active=dev"* ]] || {
    dev_error "PID atual não corresponde ao backend DEV gerenciado; processo preservado."
    exit 1
  }
  kill -TERM "$pid"
  for attempt in $(seq 1 20); do
    state="$(ps -p "$pid" -o stat= 2>/dev/null | awk '{print $1}' || true)"
    [[ -z "$state" || "$state" == Z* ]] && break
    sleep 1
  done
  state="$(ps -p "$pid" -o stat= 2>/dev/null | awk '{print $1}' || true)"
  [[ -z "$state" || "$state" == Z* ]] || {
    dev_error "Backend não encerrou por SIGTERM; sem escalada destrutiva, processo preservado."
    exit 1
  }
  rm -f "$pid_file"
  bash "$SCRIPT_DIR/start.sh" --codex-cloud --saas-only
  touch "$DEV_RUNTIME_DIR/backend.started"
fi

bash "$SCRIPT_DIR/health.sh" --codex-cloud --saas-only
dev_wait_angular_sources \
  "$DEV_ROOT/FrontEnd/src/app/routes/relatorios/relatorio-comissao-funcionario/relatorio-comissao-funcionario.ts" \
  "$DEV_ROOT/FrontEnd/src/app/routes/relatorios/relatorio-comissao-funcionario/relatorio-comissao-funcionario.html" \
  "$DEV_ROOT/FrontEnd/src/app/routes/relatorios/relatorio-comissao-funcionario/relatorio-comissao-funcionario.scss"

run_psql() {
  PGPASSWORD="$DATABASE_PASSWORD_DEV" psql -h 127.0.0.1 -p 5434 -U "$DATABASE_USERNAME_DEV" \
    -d nerisys -X -v ON_ERROR_STOP=1 "$@"
}

marker_count() {
  run_psql -Atc "select count(*) from fin_comissoes_funcionarios where left(observacoes,5)='QA22_'"
}

before="$(marker_count)"
[[ "$before" == 0 ]] || {
  dev_error "Marcadores REL-22 residuais encontrados; nada foi removido automaticamente."
  exit 1
}

fixture_created=0
cleanup() {
  local status="$1"
  trap - EXIT
  if (( fixture_created )); then
    run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo22-limpar.sql" || status=1
    fixture_created=0
    local remaining
    remaining="$(marker_count)" || status=1
    if [[ -z "${remaining:-}" || "$remaining" != 0 ]]; then
      dev_error "Limpeza REL-22 deixou resíduos: ${remaining:-desconhecido}."
      status=1
    fi
  fi
  exit "$status"
}
trap 'cleanup $?' EXIT

fixture_started_at=$SECONDS
run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo22-criar.sql"
fixture_created=1
dev_log_duration "criação da fixture REL-22" "$fixture_started_at"

bash "$SCRIPT_DIR/test.sh" --codex-cloud --saas-only --skip-stripe-health \
  --grep 'Relatório Comissão por funcionário'

artifacts="$DEV_ROOT/FrontEnd/playwright/artifacts"
pdf="$artifacts/relatorio-comissao-funcionario-22.pdf"
empty_pdf="$artifacts/relatorio-comissao-funcionario-22-vazio.pdf"
csv="$artifacts/relatorio-comissao-funcionario-22.csv"
counts="$artifacts/relatorio-comissao-funcionario-22-counts.json"
performance="$artifacts/relatorio-comissao-funcionario-22-performance.json"
[[ -s "$pdf" && -s "$empty_pdf" && -s "$csv" && -s "$counts" && -s "$performance" ]] || {
  dev_error "Evidências REL-22 incompletas."
  exit 1
}

pdf_text="$(pdftotext -layout "$pdf" -)"
pdf_header_status=0
if [[ "$pdf_text" != *"Empresa: NERITECH QA 01"* \
   || "$pdf_text" != *"Período: 01/04/2026 a 30/04/2026"* ]]; then
  pdf_header_status=1
  dev_error "PDF REL-22 não imprimiu empresa/período; o controle de cabeçalho permanece reprovado, seguindo os demais controles."
fi
expected_os="$(node -e 'const fs=require("node:fs");const d=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));process.stdout.write(d.empresaA.linhasFiltradas[0].numeroOS)' "$counts")"
[[ "$pdf_text" == *"$expected_os"* \
   && "$pdf_text" == *"=1+1 QA22_FORMULA"* \
   && "$pdf_text" == *"R$ 92,50"* \
   && "$pdf_text" == *"Subtotal pago:"* \
   && "$pdf_text" == *"Total pago:"* ]] || {
  dev_error "PDF REL-22 preenchido não confirmou O.S., linhas, moeda e subtotais."
  exit 1
}
empty_text="$(pdftotext -layout "$empty_pdf" -)"
[[ "$empty_text" == *"Nenhuma comissão paga encontrada para o período e filtros."* ]] || {
  dev_error "PDF REL-22 vazio não confirmou a mensagem de estado vazio."
  exit 1
}
grep -Fq "'=1+1 QA22_FORMULA" "$csv" || {
  dev_error "CSV REL-22 não neutralizou o valor que começa com fórmula."
  exit 1
}
node - "$counts" "$performance" <<'JS'
const fs = require('node:fs');
const evidence = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const performance = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
if (evidence.empresaA.linhasFiltradas.length !== 2 || evidence.empresaA.totalPago !== 92.5
    || evidence.empresaB.linhas !== 1 || evidence.empresaB.empresaId !== 2
    || performance.status !== 400 || performance.volumeRows !== 20001
    || performance.elapsedMs <= 0 || performance.elapsedMs >= 10000) {
  throw new Error('As evidências REL-22 não conferem com os critérios esperados.');
}
console.log(`[dev] REL-22: total QA A R$ 92,50, empresa B isolada e 20.001 linhas recusadas em ${performance.elapsedMs} ms.`);
JS

for file in "$pdf" "$empty_pdf"; do
  pages="$(pdfinfo "$file" | awk '/^Pages:/ { print $2 }')"
  [[ "$pages" =~ ^[1-9][0-9]*$ ]] || { dev_error "PDF REL-22 sem páginas: $file"; exit 1; }
done
pdftoppm -f 1 -singlefile -png -scale-to-x 1600 -scale-to-y -1 "$pdf" \
  "$artifacts/relatorio-comissao-funcionario-22-pdf-render" >/dev/null 2>&1
pdftoppm -f 1 -singlefile -png -scale-to-x 1600 -scale-to-y -1 "$empty_pdf" \
  "$artifacts/relatorio-comissao-funcionario-22-vazio-pdf-render" >/dev/null 2>&1

fixture_total="$(marker_count)"
[[ "$fixture_total" == 20006 ]] || { dev_error "Contagem QA22 inesperada antes da limpeza: $fixture_total."; exit 1; }
dev_log "PDF, CSV, PostgreSQL, empresa A/B e limpeza REL-22 conferidos; artefatos mantidos fora do Git."
if [[ "$junit_status" != 0 || "$pdf_header_status" != 0 ]]; then
  dev_error "REL-22 executou os controles independentes; homologação permanece incompleta por falha Jasper documentada."
  exit 1
fi
