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
  dev_error "REL-24 só pode executar fixtures no PostgreSQL DEV nerisys."
  exit 1
}

run_psql() {
  PGPASSWORD="$DATABASE_PASSWORD_DEV" psql -h 127.0.0.1 -p 5434 -U "$DATABASE_USERNAME_DEV" \
    -d nerisys -X -v ON_ERROR_STOP=1 "$@"
}

controller="$DEV_ROOT/backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioCustoHoraController.java"
template="$DEV_ROOT/backend/src/main/resources/reports/custo_hora.jrxml"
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
    dev_error "Maven 3.9+ necessário para compilar alterações relacionadas ao REL-24."
    exit 1
  fi
  "$maven_bin" -q -Dmaven.repo.local="$DEV_RUNTIME_DIR/tools/maven-repository" \
    -f "$DEV_ROOT/backend/pom.xml" -DskipTests package
  dev_log_duration "build incremental backend REL-24" "$build_started_at"
else
  dev_log "Reutilizando jar DEV; nenhum fonte backend mudou desde a última compilação."
  dev_log_duration "reuso do backend REL-24" "$build_started_at"
fi
[[ -s "$backend_jar" && ! "$controller" -nt "$backend_jar" && ! "$template" -nt "$backend_jar" ]] || {
  dev_error "O jar backend não incorporou o controller/template REL-24 compilado."
  exit 1
}

if [[ "$controller" -nt "$DEV_RUNTIME_DIR/backend.started" || "$template" -nt "$DEV_RUNTIME_DIR/backend.started" ]]; then
  pid_file="$DEV_RUNTIME_DIR/backend.pid"
  [[ -s "$pid_file" ]] || { dev_error "Controller REL-24 mudou, mas não há PID DEV gerenciado para recarga segura."; exit 1; }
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

bash "$SCRIPT_DIR/health.sh" --codex-cloud --saas-only
dev_wait_angular_sources \
  "$DEV_ROOT/FrontEnd/src/app/routes/relatorios/relatorio-custo-hora/relatorio-custo-hora.ts" \
  "$DEV_ROOT/FrontEnd/src/app/routes/relatorios/relatorio-custo-hora/relatorio-custo-hora.html" \
  "$DEV_ROOT/FrontEnd/src/app/routes/relatorios/relatorio-custo-hora/relatorio-custo-hora.scss"

marker_count() {
  run_psql -Atc "select
    (select count(*) from ordens_servico where empresa_id=1 and numero_os like 'QA24_OS_%') +
    (select count(*) from status_os where empresa_id=1 and codigo like 'QA24_%') +
    (select count(*) from funcionarios where empresa_id=1 and matricula like 'QA24_%') +
    (select count(*) from departamentos_contabio where empresa_id=1 and codigo='QA24_AREA') +
    (select count(*) from servicos where empresa_id=1 and nome='QA24 Serviço') +
    (select count(*) from veiculos where empresa_id=1 and placa='Q24HV24') +
    (select count(*) from marcas_veiculos where empresa_id=1 and nome='QA24 Marca')"
}

before="$(marker_count)"
[[ "$before" == 0 ]] || {
  dev_error "Marcadores REL-24 residuais encontrados; nada foi removido automaticamente."
  exit 1
}

fixture_created=0
cleanup() {
  local status="$1"
  trap - EXIT
  if (( fixture_created )); then
    run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo24-limpar.sql" >/dev/null || status=1
    fixture_created=0
    local remaining
    remaining="$(marker_count)" || status=1
    if [[ -z "${remaining:-}" || "$remaining" != 0 ]]; then
      dev_error "Limpeza REL-24 deixou resíduos: ${remaining:-desconhecido}."
      status=1
    else
      dev_log "Limpeza REL-24 verificada: zero resíduos QA24."
    fi
  fi
  exit "$status"
}
trap 'cleanup $?' EXIT

fixture_started_at=$SECONDS
run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo24-criar.sql"
fixture_created=1
dev_log_duration "criação da fixture REL-24" "$fixture_started_at"

bash "$SCRIPT_DIR/test.sh" --codex-cloud --saas-only --skip-stripe-health \
  --grep 'Relatório Custo da hora'

artifacts="$DEV_ROOT/FrontEnd/playwright/artifacts"
pdf="$artifacts/relatorio-custo-hora-24.pdf"
empty_pdf="$artifacts/relatorio-custo-hora-24-vazio.pdf"
counts="$artifacts/relatorio-custo-hora-24-counts.json"
csv="$artifacts/relatorio-custo-hora-24.csv"
[[ -s "$pdf" && -s "$empty_pdf" && -s "$csv" && -s "$counts" ]] || {
  dev_error "Evidências REL-24 incompletas."
  exit 1
}

pdf_text="$(pdftotext -layout "$pdf" -)"
empty_text="$(pdftotext -layout "$empty_pdf" -)"
[[ "$pdf_text" == *"Custo da hora"* && "$pdf_text" == *"NERITECH QA 01"* && "$pdf_text" == *"01/04/2026 a 30/04/2026"* \
   && "$pdf_text" == *"QA24 Mecânicos"* && "$pdf_text" == *"QA24 Área"* ]] || {
  dev_error "PDF REL-24 preenchido não confirmou título, empresa, período ou linha QA24."
  exit 1
}
[[ "$pdf_text" == *"R$"* && "$pdf_text" == *"125,50"* ]] || {
  dev_error "PDF REL-24 não mostrou o custo informado como parâmetro em pt-BR."
  exit 1
}
[[ "$empty_text" == *"Custo da hora"* && "$empty_text" == *"NERITECH QA 01"* && "$empty_text" == *"01/02/2099 a 28/02/2099"* \
   && "$empty_text" == *"Nenhum apontamento de serviço encontrado para os filtros."* ]] || {
  dev_error "PDF REL-24 vazio não confirmou título, cabeçalho, período e mensagem vazia."
  exit 1
}
[[ "$empty_text" != *"QA24 Mecânicos"* && "$empty_text" != *"QA24 Área"* ]] || {
  dev_error "PDF REL-24 vazio expôs linhas QA24."
  exit 1
}
dev_log "PDF REL-24 preenchido/vazio e CSV validados por conteúdo."

pdfinfo "$pdf" | rg -q '^Pages:[[:space:]]+1$'
pdfinfo "$empty_pdf" | rg -q '^Pages:[[:space:]]+1$'
pdftoppm -f 1 -singlefile -r 100 -png "$pdf" "$artifacts/relatorio-custo-hora-24-pdf-render" >/dev/null 2>&1
pdftoppm -f 1 -singlefile -r 100 -png "$empty_pdf" "$artifacts/relatorio-custo-hora-24-vazio-pdf-render" >/dev/null 2>&1
