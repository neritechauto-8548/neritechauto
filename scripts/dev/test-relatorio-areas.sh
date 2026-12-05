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
  dev_error "REL-25 só pode executar fixtures no PostgreSQL DEV nerisys."
  exit 1
}

run_psql() {
  PGPASSWORD="$DATABASE_PASSWORD_DEV" psql -h 127.0.0.1 -p 5434 -U "$DATABASE_USERNAME_DEV" \
    -d nerisys -X -v ON_ERROR_STOP=1 "$@"
}

controller="$DEV_ROOT/backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioAreasController.java"
template="$DEV_ROOT/backend/src/main/resources/reports/areas_relatorio.jrxml"
backend_jar="$DEV_ROOT/backend/target/saas-0.0.1-SNAPSHOT.jar"
build_started_at=$SECONDS
backend_build_required=0
[[ -s "$backend_jar" ]] || backend_build_required=1
if [[ -s "$backend_jar" && "$DEV_ROOT/backend/pom.xml" -nt "$backend_jar" ]]; then backend_build_required=1; fi
if [[ -s "$backend_jar" ]] && find "$DEV_ROOT/backend/src/main" -type f -newer "$backend_jar" -print -quit | rg -q .; then
  backend_build_required=1
fi
if (( backend_build_required )); then
  if command -v mvn >/dev/null 2>&1 && dev_maven_is_supported "$(command -v mvn)"; then
    maven_bin="$(command -v mvn)"
  elif dev_maven_is_supported "$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"; then
    maven_bin="$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"
  else
    dev_error "Maven 3.9+ necessário para compilar alterações backend relacionadas aos relatórios."
    exit 1
  fi
  "$maven_bin" -q -Dmaven.repo.local="$DEV_RUNTIME_DIR/tools/maven-repository" \
    -f "$DEV_ROOT/backend/pom.xml" -DskipTests package
  dev_log_duration "build incremental backend REL-25" "$build_started_at"
else
  dev_log "Reutilizando jar DEV; fontes backend sem alterações desde a última compilação."
  dev_log_duration "reuso do backend REL-25" "$build_started_at"
fi
[[ -s "$backend_jar" && ! "$controller" -nt "$backend_jar" && ! "$template" -nt "$backend_jar" ]] || {
  dev_error "O jar backend não incorporou o controller/template do relatório de áreas."
  exit 1
}

if [[ "$controller" -nt "$DEV_RUNTIME_DIR/backend.started" || "$template" -nt "$DEV_RUNTIME_DIR/backend.started" ]]; then
  pid_file="$DEV_RUNTIME_DIR/backend.pid"
  [[ -s "$pid_file" ]] || { dev_error "Controller REL-25 mudou, mas não há PID DEV gerenciado para recarga segura."; exit 1; }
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
  for attempt in $(seq 1 75); do
    state="$(ps -p "$pid" -o stat= 2>/dev/null | awk '{print $1}' || true)"
    [[ -z "$state" || "$state" == Z* ]] && break
    sleep 1
  done
  state="$(ps -p "$pid" -o stat= 2>/dev/null | awk '{print $1}' || true)"
  [[ -z "$state" || "$state" == Z* ]] || {
    dev_error "Backend não encerrou por SIGTERM em 75 segundos; processo preservado."
    exit 1
  }
  rm -f "$pid_file"
  bash "$SCRIPT_DIR/start.sh" --codex-cloud --saas-only
  touch "$DEV_RUNTIME_DIR/backend.started"
fi

health_started_at=$SECONDS
bash "$SCRIPT_DIR/health.sh" --codex-cloud --saas-only
dev_log_duration "reutilização/health DEV REL-25" "$health_started_at"
dev_wait_angular_sources \
  "$DEV_ROOT/FrontEnd/src/app/routes/relatorios/relatorio-areas/relatorio-areas.ts" \
  "$DEV_ROOT/FrontEnd/src/app/routes/relatorios/relatorio-areas/relatorio-areas.html" \
  "$DEV_ROOT/FrontEnd/src/app/routes/relatorios/relatorio-areas/relatorio-areas.scss"

marker_count() {
  run_psql -Atc "select
    (select count(*) from departamentos_contabio where codigo like 'QA25_%') +
    (select count(*) from subareas_oficina s join departamentos_contabio a on a.empresa_id=s.empresa_id and a.id=s.area_id where a.codigo like 'QA25_%')"
}

before="$(marker_count)"
[[ "$before" == 0 ]] || {
  dev_error "Marcadores REL-25 residuais encontrados; nada foi removido automaticamente."
  exit 1
}

fixture_created=0
cleanup() {
  local status="$1"
  trap - EXIT
  if (( fixture_created )); then
    run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo25-limpar.sql" >/dev/null || status=1
    fixture_created=0
    local remaining
    remaining="$(marker_count)" || status=1
    if [[ -z "${remaining:-}" || "$remaining" != 0 ]]; then
      dev_error "Limpeza REL-25 deixou resíduos: ${remaining:-desconhecido}."
      status=1
    else
      dev_log "Limpeza REL-25 verificada: zero resíduos QA25."
    fi
  fi
  exit "$status"
}
trap 'cleanup $?' EXIT

fixture_started_at=$SECONDS
run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo25-criar.sql"
fixture_created=1
dev_log_duration "criação da fixture REL-25" "$fixture_started_at"

bash "$SCRIPT_DIR/test.sh" --codex-cloud --saas-only --skip-stripe-health \
  --grep 'Relatório Áreas'

artifacts="$DEV_ROOT/FrontEnd/playwright/artifacts"
pdf="$artifacts/relatorio-areas-25.pdf"
empty_pdf="$artifacts/relatorio-areas-25-vazio.pdf"
csv="$artifacts/relatorio-areas-25.csv"
counts="$artifacts/relatorio-areas-25-counts.json"
[[ -s "$pdf" && -s "$empty_pdf" && -s "$csv" && -s "$counts" ]] || {
  dev_error "Evidências REL-25 incompletas."
  exit 1
}

pdf_text="$(pdftotext -layout "$pdf" -)"
empty_text="$(pdftotext -layout "$empty_pdf" -)"
[[ "$pdf_text" == *"Áreas e subáreas"* && "$pdf_text" == *"QA25 Área Alfa"* \
   && "$pdf_text" == *"QA25 Subárea Alfa ativa"* && "$pdf_text" == *"Áreas: 4 | Subáreas: 4"* ]] || {
  dev_error "PDF REL-25 preenchido não confirmou título, hierarquia e totais QA25."
  exit 1
}
[[ "$pdf_text" != *"QA25 Área Empresa B"* ]] || {
  dev_error "PDF REL-25 da empresa A expôs dado QA25 da empresa B."
  exit 1
}
[[ "$empty_text" == *"Áreas e subáreas"* && "$empty_text" == *"Nenhuma área encontrada para os filtros."* \
   && "$empty_text" != *"QA25 Área Alfa"* ]] || {
  dev_error "PDF REL-25 vazio não confirmou título/mensagem ou expôs linhas QA25."
  exit 1
}
[[ "$(cat "$csv")" == *"'=1+1 QA25 Área fórmula"* && "$(cat "$csv")" == *"'+1 QA25 Subárea fórmula"* ]] || {
  dev_error "CSV REL-25 não preservou BOM/linhas ou não neutralizou fórmulas."
  exit 1
}
[[ "$(head -c 3 "$csv" | od -An -tx1 | tr -d ' \n')" == "efbbbf" ]] || {
  dev_error "CSV REL-25 não contém BOM UTF-8."
  exit 1
}
pdfinfo "$pdf" | rg -q '^Pages:[[:space:]]+[1-9][0-9]*$'
pdfinfo "$empty_pdf" | rg -q '^Pages:[[:space:]]+1$'
pdftoppm -f 1 -singlefile -r 100 -png "$pdf" "$artifacts/relatorio-areas-25-pdf-render" >/dev/null 2>&1
pdftoppm -f 1 -singlefile -r 100 -png "$empty_pdf" "$artifacts/relatorio-areas-25-vazio-pdf-render" >/dev/null 2>&1
dev_log "PDFs preenchido/vazio renderizados; CSV BOM e neutralização de fórmulas confirmados."
