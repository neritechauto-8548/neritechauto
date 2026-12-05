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
  dev_error "REL-23 só pode executar fixtures no PostgreSQL DEV nerisys."
  exit 1
}

if command -v mvn >/dev/null 2>&1 && dev_maven_is_supported "$(command -v mvn)"; then
  maven_bin="$(command -v mvn)"
elif dev_maven_is_supported "$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"; then
  maven_bin="$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"
else
  dev_error "Maven 3.9+ necessário para os testes direcionados REL-23."
  exit 1
fi

run_psql() {
  PGPASSWORD="$DATABASE_PASSWORD_DEV" psql -h 127.0.0.1 -p 5434 -U "$DATABASE_USERNAME_DEV" \
    -d nerisys -X -v ON_ERROR_STOP=1 "$@"
}

controller="$DEV_ROOT/backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioHorasVendidasController.java"
template="$DEV_ROOT/backend/src/main/resources/reports/horas_vendidas.jrxml"
backend_jar="$DEV_ROOT/backend/target/saas-0.0.1-SNAPSHOT.jar"
build_started_at=$SECONDS
"$maven_bin" -q -Dmaven.repo.local="$DEV_RUNTIME_DIR/tools/maven-repository" \
  -f "$DEV_ROOT/backend/pom.xml" -DskipTests package
dev_log_duration "build incremental backend REL-23" "$build_started_at"
[[ -s "$backend_jar" && ! "$controller" -nt "$backend_jar" && ! "$template" -nt "$backend_jar" ]] || {
  dev_error "O jar backend não incorporou as fontes REL-23 compiladas."
  exit 1
}

if [[ "$controller" -nt "$DEV_RUNTIME_DIR/backend.started" || "$template" -nt "$DEV_RUNTIME_DIR/backend.started" ]]; then
  pid_file="$DEV_RUNTIME_DIR/backend.pid"
  [[ -s "$pid_file" ]] || { dev_error "Backend REL-23 mudou, mas não há PID DEV gerenciado para recarga segura."; exit 1; }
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
    dev_error "Backend não encerrou por SIGTERM em 75 segundos; sem escalada destrutiva, processo preservado."
    exit 1
  }
  rm -f "$pid_file"
  bash "$SCRIPT_DIR/start.sh" --codex-cloud --saas-only
  touch "$DEV_RUNTIME_DIR/backend.started"
fi

bash "$SCRIPT_DIR/health.sh" --codex-cloud --saas-only
dev_wait_angular_sources \
  "$DEV_ROOT/FrontEnd/src/app/routes/relatorios/relatorio-horas-vendidas/relatorio-horas-vendidas.ts" \
  "$DEV_ROOT/FrontEnd/src/app/routes/relatorios/relatorio-horas-vendidas/relatorio-horas-vendidas.html" \
  "$DEV_ROOT/FrontEnd/src/app/routes/relatorios/relatorio-horas-vendidas/relatorio-horas-vendidas.scss"

marker_count() {
  run_psql -Atc "select
    (select count(*) from ordens_servico where numero_os like 'QA23_OS_%' or numero_os like 'QA23_LIMIT_%') +
    (select count(*) from status_os where codigo like 'QA23_%') +
    (select count(*) from funcionarios where matricula like 'QA23_%') +
    (select count(*) from departamentos_contabio where codigo like 'QA23_%') +
    (select count(*) from servicos where nome like 'QA23_%') +
    (select count(*) from veiculos where placa like 'Q23HV%') +
    (select count(*) from marcas_veiculos where nome like 'QA23_%')"
}

before="$(marker_count)"
[[ "$before" == 0 ]] || {
  dev_error "Marcadores REL-23 residuais encontrados; nada foi removido automaticamente."
  exit 1
}

fixture_created=0
cleanup() {
  local status="$1"
  trap - EXIT
  if (( fixture_created )); then
    run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo23-limpar.sql" >/dev/null || status=1
    fixture_created=0
    local remaining
    remaining="$(marker_count)" || status=1
    if [[ -z "${remaining:-}" || "$remaining" != 0 ]]; then
      dev_error "Limpeza REL-23 deixou resíduos: ${remaining:-desconhecido}."
      status=1
    else
      dev_log "Limpeza REL-23 verificada: zero resíduos QA23."
    fi
  fi
  exit "$status"
}
trap 'cleanup $?' EXIT

fixture_started_at=$SECONDS
run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo23-criar.sql"
fixture_created=1
dev_log_duration "criação da fixture REL-23" "$fixture_started_at"

bash "$SCRIPT_DIR/test.sh" --codex-cloud --saas-only --skip-stripe-health \
  --grep 'Relatório Horas vendidas'

artifacts="$DEV_ROOT/FrontEnd/playwright/artifacts"
pdf="$artifacts/relatorio-horas-vendidas-23.pdf"
empty_pdf="$artifacts/relatorio-horas-vendidas-23-vazio.pdf"
counts="$artifacts/relatorio-horas-vendidas-23-counts.json"
[[ -s "$pdf" && -s "$empty_pdf" && -s "$counts" ]] || {
  dev_error "Evidências REL-23 incompletas."
  exit 1
}
pdf_text="$(pdftotext -layout "$pdf" -)"
empty_text="$(pdftotext -layout "$empty_pdf" -)"
[[ "$pdf_text" == *"NERITECH QA 01"* ]] || {
  dev_error "PDF REL-23 preenchido não imprimiu a empresa selecionada."
  exit 1
}
[[ "$pdf_text" == *"01/04/2026 a 30/04/2026"* ]] || {
  dev_error "PDF REL-23 preenchido não imprimiu o período esperado."
  exit 1
}
[[ "$pdf_text" == *"QA23 Modelo 2025"* && "$pdf_text" == *"Total vendido"* ]] || {
  dev_error "PDF REL-23 preenchido não confirmou modelo/versão e totais."
  exit 1
}
[[ "$empty_text" == *"NERITECH QA 01"* && "$empty_text" == *"01/02/2099 a 28/02/2099"* \
   && "$empty_text" == *"Nenhuma hora vendida encontrada para os filtros selecionados."* ]] || {
  dev_error "PDF REL-23 vazio não confirmou cabeçalho, período e mensagem vazia."
  exit 1
}
[[ "$empty_text" != *"FUNCIONARIO:"* && "$empty_text" != *"Total vendido"* \
   && "$empty_text" != *"QA23 Mecânicos"* ]] || {
  dev_error "PDF REL-23 vazio expôs a linha técnica usada para manter o cabeçalho."
  exit 1
}
dev_log "PDF REL-23 preenchido e vazio confirmados por pdftotext."
