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
  dev_error "REL-26 só pode executar fixtures no PostgreSQL DEV nerisys."
  exit 1
}

run_psql() {
  PGPASSWORD="$DATABASE_PASSWORD_DEV" psql -h 127.0.0.1 -p 5434 -U "$DATABASE_USERNAME_DEV" \
    -d nerisys -X -v ON_ERROR_STOP=1 "$@"
}

controller="$DEV_ROOT/backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioSeguradorasController.java"
template="$DEV_ROOT/backend/src/main/resources/reports/seguradoras_relatorio.jrxml"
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
    dev_error "Maven 3.9+ necessário para compilar alterações backend dos relatórios."
    exit 1
  fi
  "$maven_bin" -q -Dmaven.repo.local="$DEV_RUNTIME_DIR/tools/maven-repository" \
    -f "$DEV_ROOT/backend/pom.xml" -DskipTests package
  dev_log_duration "build incremental backend REL-26" "$build_started_at"
else
  dev_log "Reutilizando jar DEV; fontes backend sem alterações desde a última compilação."
  dev_log_duration "reuso do backend REL-26" "$build_started_at"
fi
[[ -s "$backend_jar" && ! "$controller" -nt "$backend_jar" && ! "$template" -nt "$backend_jar" ]] || {
  dev_error "O jar backend não incorporou o controller/template REL-26 compilado."
  exit 1
}

if [[ "$controller" -nt "$DEV_RUNTIME_DIR/backend.started" || "$template" -nt "$DEV_RUNTIME_DIR/backend.started" ]]; then
  pid_file="$DEV_RUNTIME_DIR/backend.pid"
  [[ -s "$pid_file" ]] || { dev_error "Controller REL-26 mudou, mas não há PID DEV gerenciado para recarga segura."; exit 1; }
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
dev_log_duration "reutilização/health DEV REL-26" "$health_started_at"
dev_wait_angular_sources \
  "$DEV_ROOT/FrontEnd/src/app/routes/relatorios/relatorio-seguradoras/relatorio-seguradoras.ts" \
  "$DEV_ROOT/FrontEnd/src/app/routes/relatorios/relatorio-seguradoras/relatorio-seguradoras.html" \
  "$DEV_ROOT/FrontEnd/src/app/routes/relatorios/relatorio-seguradoras/relatorio-seguradoras.scss"

schema_contract="$(run_psql -Atc "select
  (select count(*) from information_schema.columns where table_schema='public' and table_name='seguradoras' and column_name in ('estado','cidade')) || '|' ||
  (select count(*) from flyway_schema_history where success and version='386')")"
[[ "$schema_contract" == "2|1" ]] || {
  dev_error "Schema DEV sem estado/cidade no baseline ou Flyway inesperado; nenhuma migration foi aplicada."
  exit 1
}
dev_log "Localidade existente no schema base da seguradora; Flyway DEV validado sem mudança estrutural."

marker_count() {
  run_psql -Atc "select count(*) from seguradoras where razao_social like 'QA26_RAZAO_%' or razao_social like 'REL26PERF_RAZAO_%'"
}

before="$(marker_count)"
[[ "$before" == 0 ]] || {
  dev_error "Marcadores REL-26 residuais encontrados; nada foi removido automaticamente."
  exit 1
}

fixture_created=0
cleanup() {
  local status="$1"
  trap - EXIT
  if (( fixture_created )); then
    run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo26-limpar.sql" >/dev/null || status=1
    fixture_created=0
    local remaining
    remaining="$(marker_count)" || status=1
    if [[ -z "${remaining:-}" || "$remaining" != 0 ]]; then
      dev_error "Limpeza REL-26 deixou resíduos: ${remaining:-desconhecido}."
      status=1
    else
      dev_log "Limpeza REL-26 verificada: zero resíduos QA/performance."
    fi
  fi
  exit "$status"
}
trap 'cleanup $?' EXIT

fixture_started_at=$SECONDS
run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo26-criar.sql"
fixture_created=1
dev_log_duration "criação da fixture REL-26" "$fixture_started_at"

bash "$SCRIPT_DIR/test.sh" --codex-cloud --saas-only --skip-stripe-health \
  --grep 'Relatório Seguradoras'

artifacts="$DEV_ROOT/FrontEnd/playwright/artifacts"
pdf="$artifacts/relatorio-seguradoras-26.pdf"
empty_pdf="$artifacts/relatorio-seguradoras-26-vazio.pdf"
csv="$artifacts/relatorio-seguradoras-26.csv"
counts="$artifacts/relatorio-seguradoras-26-counts.json"
[[ -s "$pdf" && -s "$empty_pdf" && -s "$csv" && -s "$counts" ]] || {
  dev_error "Evidências REL-26 incompletas."
  exit 1
}

pdf_text="$(pdftotext -layout "$pdf" -)"
empty_text="$(pdftotext -layout "$empty_pdf" -)"
pdf_text_flat="$(tr '\n\r\t' '   ' <<< "$pdf_text" | tr -s ' ')"
empty_text_flat="$(tr '\n\r\t' '   ' <<< "$empty_text" | tr -s ' ')"
[[ "$pdf_text_flat" == *"Seguradoras"* && "$pdf_text_flat" == *"Empresa: NERITECH QA 01"* \
   && "$pdf_text_flat" == *"QA26 Seguradora Alfa"* && "$pdf_text_flat" == *"São Paulo"* \
   && "$pdf_text_flat" == *"=1+1 QA26 Seguradora fórmula"* ]] \
   && grep -Eq 'Cadastros encontrados: +5' <<< "$pdf_text_flat" || {
  dev_error "PDF REL-26 preenchido não confirmou título, totais ou linhas QA26."
  exit 1
}
[[ "$pdf_text" != *"QA26 Seguradora Empresa B"* ]] || {
  dev_error "PDF REL-26 da empresa A expôs seguradora QA26 da empresa B."
  exit 1
}
[[ "$empty_text_flat" == *"Seguradoras"* && "$empty_text_flat" == *"Empresa: NERITECH QA 01"* \
   && "$empty_text_flat" == *"Nenhuma seguradora encontrada para os filtros."* \
   && "$empty_text_flat" != *"QA26 Seguradora"* ]] \
   && grep -Eq 'Cadastros encontrados: +0' <<< "$empty_text_flat" || {
  dev_error "PDF REL-26 vazio não preservou cabeçalho/mensagem ou expôs linhas QA26."
  exit 1
}
[[ "$(cat "$csv")" == *"'=1+1 QA26 Seguradora fórmula"* \
   && "$(cat "$csv")" != *"QA26 Seguradora Empresa B"* ]] || {
  dev_error "CSV REL-26 não neutralizou fórmulas ou incluiu seguradora de outro tenant."
  exit 1
}
[[ "$(head -c 3 "$csv" | od -An -tx1 | tr -d ' \n')" == "efbbbf" ]] || {
  dev_error "CSV REL-26 não contém BOM UTF-8."
  exit 1
}
pdfinfo "$pdf" | rg -q '^Pages:[[:space:]]+1$'
pdfinfo "$empty_pdf" | rg -q '^Pages:[[:space:]]+1$'
pdftoppm -f 1 -singlefile -r 100 -png "$pdf" "$artifacts/relatorio-seguradoras-26-pdf-render" >/dev/null 2>&1
pdftoppm -f 1 -singlefile -r 100 -png "$empty_pdf" "$artifacts/relatorio-seguradoras-26-vazio-pdf-render" >/dev/null 2>&1
dev_log "PDFs preenchido/vazio renderizados; CSV BOM, tenant e neutralização de fórmula confirmados."
