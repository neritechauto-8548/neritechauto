#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEV_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
export DEV_ENV_FILE="$DEV_ROOT/.dev/codex-cloud-runtime.env"
source "$SCRIPT_DIR/common.sh"
force_backend_build=0
while (($#)); do
  case "$1" in
    --force-backend-build) force_backend_build=1 ;;
    *) dev_error "Opção desconhecida: $1"; exit 2 ;;
  esac
  shift
done
dev_use_java21
dev_use_node22
dev_load_env
dev_ensure_codex_postgres
dev_validate_database_target
[[ "$DEV_DATABASE_MODE" == codex-local && "$DEV_DATABASE_NAME" == nerisys ]] || {
  dev_error "REL-21 só pode executar fixtures no PostgreSQL DEV nerisys."
  exit 1
}

if command -v mvn >/dev/null 2>&1 && dev_maven_is_supported "$(command -v mvn)"; then
  maven_bin="$(command -v mvn)"
elif dev_maven_is_supported "$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"; then
  maven_bin="$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"
else
  dev_error "Maven 3.9+ necessário para os testes direcionados REL-21."
  exit 1
fi

run_psql() {
  PGPASSWORD="$DATABASE_PASSWORD_DEV" psql -h 127.0.0.1 -p 5434 -U "$DATABASE_USERNAME_DEV" \
    -d nerisys -X -v ON_ERROR_STOP=1 "$@"
}

marker_count() {
  run_psql -Atc "select
    (select count(*) from fin_tipos_documento where sigla like 'QA21%') +
    (select count(*) from fin_faturas where numero_fatura like 'QA21_%') +
    (select count(*) from fin_contas_receber where numero_titulo like 'QA21_%') +
    (select count(*) from fin_comissoes_funcionarios where observacoes like 'QA21_%')"
}

before="$(marker_count)"
[[ "$before" == 0 ]] || {
  dev_error "Marcadores REL-21 residuais encontrados; nada foi removido automaticamente."
  exit 1
}

test_file="$DEV_ROOT/backend/src/test/java/com/neritech/saas/relatorios/RelatorioComissaoFinanceiroJasperTemplateTest.java"
controller="$DEV_ROOT/backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioComissaoFinanceiroController.java"
template="$DEV_ROOT/backend/src/main/resources/reports/comissao_financeiro.jrxml"
backend_jar="$DEV_ROOT/backend/target/saas-0.0.1-SNAPSHOT.jar"
test_report="$DEV_ROOT/backend/target/surefire-reports/TEST-com.neritech.saas.relatorios.RelatorioComissaoFinanceiroJasperTemplateTest.xml"
if (( ! force_backend_build )) && [[ -s "$backend_jar" && -s "$test_report" \
    && ! "$controller" -nt "$backend_jar" && ! "$template" -nt "$backend_jar" \
    && ! "$test_file" -nt "$test_report" ]]; then
  python3 - "$test_report" <<'PY'
import sys
import xml.etree.ElementTree as ET
root = ET.parse(sys.argv[1]).getroot()
tests = int(root.attrib.get("tests", "0"))
failures = int(root.attrib.get("failures", "0")) + int(root.attrib.get("errors", "0"))
if tests != 2 or failures:
    raise SystemExit(f"Evidência JUnit Jasper REL-21 não está aprovada: testes={tests}, falhas={failures}.")
print(f"[dev] Reutilizando backend REL-21 compilado e JUnit Jasper: {tests} aprovados, 0 falhos.")
PY
else
  build_started_at=$SECONDS
  "$maven_bin" -q -Dmaven.repo.local="$DEV_RUNTIME_DIR/tools/maven-repository" \
    -f "$DEV_ROOT/backend/pom.xml" -Dtest=RelatorioComissaoFinanceiroJasperTemplateTest test
  dev_log_duration "JUnit Jasper direcionado REL-21" "$build_started_at"
  python3 - "$test_report" <<'PY'
import sys
import xml.etree.ElementTree as ET
root = ET.parse(sys.argv[1]).getroot()
tests = int(root.attrib.get("tests", "0"))
failures = int(root.attrib.get("failures", "0")) + int(root.attrib.get("errors", "0"))
if tests != 2 or failures:
    raise SystemExit(f"JUnit Jasper REL-21 inesperado: testes={tests}, falhas={failures}.")
print(f"[dev] JUnit Jasper REL-21: {tests} aprovados, 0 falhos.")
PY

  package_started_at=$SECONDS
  "$maven_bin" -q -Dmaven.repo.local="$DEV_RUNTIME_DIR/tools/maven-repository" \
    -f "$DEV_ROOT/backend/pom.xml" -DskipTests package
  dev_log_duration "compilação incremental backend REL-21" "$package_started_at"
fi
[[ -s "$backend_jar" && ! "$controller" -nt "$backend_jar" && ! "$template" -nt "$backend_jar" ]] || {
  dev_error "O jar backend não incorporou as fontes REL-21 compiladas."
  exit 1
}

restart_backend_for_new_jar() {
  local pid_file="$DEV_RUNTIME_DIR/backend.pid" jar="$backend_jar" pid args state attempt
  [[ -s "$pid_file" ]] || {
    dev_error "Não há PID gerenciado para reiniciar o backend atualizado; processo preservado."
    return 1
  }
  pid="$(<"$pid_file")"
  [[ "$pid" =~ ^[0-9]+$ ]] || {
    dev_error "O PID de backend gerenciado não identifica processo ativo; processo preservado."
    return 1
  }
  state="$(ps -p "$pid" -o stat= 2>/dev/null | awk '{print $1}' || true)"
  if [[ -z "$state" || "$state" == Z* ]]; then
    if python3 - <<'PY'
import socket
with socket.socket() as sock:
    sock.settimeout(0.4)
    try:
        sock.connect(("127.0.0.1", 8080))
    except OSError:
        raise SystemExit(1)
PY
    then
      dev_error "PID gerenciado expirou, mas a porta 8080 está ocupada; processo e registro preservados."
      return 1
    fi
    rm -f "$pid_file"
    dev_log "Registro de PID obsoleto removido após confirmar processo encerrado e porta 8080 livre."
    return 0
  fi
  [[ -r "/proc/$pid/cmdline" ]] || {
    dev_error "O processo gerenciado não permite validar sua configuração; processo preservado."
    return 1
  }
  args="$(tr '\0' ' ' < "/proc/$pid/cmdline")"
  [[ "$args" == *"$jar"* && "$args" == *"--spring.profiles.active=dev"* ]] || {
    dev_error "O PID não corresponde ao backend DEV esperado; processo preservado."
    return 1
  }
  kill -TERM "$pid"
  for attempt in $(seq 1 20); do
    if [[ ! -r "/proc/$pid/cmdline" ]]; then break; fi
    state="$(ps -p "$pid" -o stat= 2>/dev/null | awk '{print $1}')"
    [[ "$state" == Z* ]] && break
    sleep 1
  done
  if [[ -r "/proc/$pid/cmdline" ]]; then
    state="$(ps -p "$pid" -o stat= 2>/dev/null | awk '{print $1}')"
    if [[ "$state" != Z* ]]; then
      dev_error "Backend não encerrou após SIGTERM; processo preservado, sem SIGKILL."
      return 1
    fi
  fi
  rm -f "$pid_file"
  dev_log "Backend DEV encerrado de forma controlada para carregar o jar REL-21."
}

if [[ "$controller" -nt "$DEV_RUNTIME_DIR/backend.started" || "$template" -nt "$DEV_RUNTIME_DIR/backend.started" ]]; then
  restart_backend_for_new_jar
  bash "$SCRIPT_DIR/start.sh" --codex-cloud --saas-only
  touch "$DEV_RUNTIME_DIR/backend.started"
fi
bash "$SCRIPT_DIR/health.sh" --codex-cloud --saas-only

dev_wait_angular_sources \
  "$DEV_ROOT/FrontEnd/src/app/routes/relatorios/relatorio-comissao-financeiro/relatorio-comissao-financeiro.ts" \
  "$DEV_ROOT/FrontEnd/src/app/routes/relatorios/relatorio-comissao-financeiro/relatorio-comissao-financeiro.html" \
  "$DEV_ROOT/FrontEnd/src/app/routes/relatorios/relatorio-comissao-financeiro/relatorio-comissao-financeiro.scss"

fixture_created=0
cleanup() {
  local status="$1"
  trap - EXIT
  if (( fixture_created )); then
    run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo21-limpar.sql" || status=1
    fixture_created=0
    local remaining
    remaining="$(marker_count)" || status=1
    if [[ -z "${remaining:-}" || "$remaining" != 0 ]]; then
      dev_error "Limpeza REL-21 deixou resíduos: ${remaining:-desconhecido}."
      status=1
    else
      dev_log "Limpeza PostgreSQL REL-21 confirmada: nenhum marcador restante."
    fi
  fi
  exit "$status"
}
trap 'cleanup $?' EXIT

fixture_started_at=$SECONDS
fixture_created=1
run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo21-criar.sql"
fixture_persisted="$(run_psql -Atc "select
  (select count(*) from fin_tipos_documento where sigla like 'QA21%') || '|' ||
  (select count(*) from fin_faturas where numero_fatura like 'QA21_%') || '|' ||
  (select count(*) from fin_contas_receber where numero_titulo like 'QA21_%') || '|' ||
  (select count(*) from fin_comissoes_funcionarios where observacoes like 'QA21_%')")"
[[ "$fixture_persisted" == "2|4|5|20004" ]] || {
  dev_error "Fixture REL-21 divergente do esperado: $fixture_persisted."
  exit 1
}
persisted_values="$(run_psql -Atc "select jsonb_build_object(
  'aberta', (select jsonb_build_object('base',base_calculo,'percentual',percentual_comissao,'comissao',valor_comissao,'desconto',desconto_aplicado,'paga',paga) from fin_comissoes_funcionarios where observacoes='QA21_ABERTO'),
  'liquidada', (select jsonb_build_object('base',base_calculo,'percentual',percentual_comissao,'comissao',valor_comissao,'paga',paga) from fin_comissoes_funcionarios where observacoes='QA21_LIQUIDADO'),
  'volumeRows', (select count(*) from fin_comissoes_funcionarios where observacoes like 'QA21_VOLUME_%')
)::text")"
dev_log_duration "criação e reconciliação de fixture PostgreSQL REL-21 ($fixture_persisted; valores conferidos)" "$fixture_started_at"

playwright_started_at=$SECONDS
bash "$SCRIPT_DIR/test.sh" --codex-cloud --saas-only --skip-stripe-health \
  --grep 'Relatório Comissão por financeiro'
dev_log_duration "Playwright direcionado REL-21" "$playwright_started_at"

artifacts="$DEV_ROOT/FrontEnd/playwright/artifacts"
pdf="$artifacts/relatorio-comissao-financeiro-21.pdf"
empty_pdf="$artifacts/relatorio-comissao-financeiro-21-vazio.pdf"
csv="$artifacts/relatorio-comissao-financeiro-21.csv"
counts="$artifacts/relatorio-comissao-financeiro-21-counts.json"
[[ -s "$pdf" && -s "$empty_pdf" && -s "$csv" && -s "$counts" ]] || {
  dev_error "Evidências de exportação REL-21 incompletas."
  exit 1
}
pdf_text="$(pdftotext -layout "$pdf" -)"
company_name="$(run_psql -Atc "select coalesce(nullif(trim(nome_fantasia),''), razao_social) from empresa where id=1")"
[[ "$pdf_text" == *"$company_name"* && "$pdf_text" == *"QA21 Documento B"* \
   && "$pdf_text" == *"QA21_COMISSAO"* && "$pdf_text" == *"R$ 800,00"* \
   && "$pdf_text" == *"R$ 80,00"* && "$pdf_text" == *"LIQUIDADO"* ]] || {
  dev_error "PDF REL-21 não confirmou empresa, comissão liquidada e valores pt-BR."
  exit 1
}
empty_pdf_text="$(pdftotext -layout "$empty_pdf" -)"
[[ "$empty_pdf_text" == *"$company_name"* && "$empty_pdf_text" == *"Nenhuma comissão financeira encontrada"* ]] || {
  dev_error "PDF vazio REL-21 não exibiu empresa e estado sem dados."
  exit 1
}
pdftoppm -f 1 -l 1 -png -singlefile "$pdf" "$artifacts/relatorio-comissao-financeiro-21-pdf-render" >/dev/null 2>&1
pdftoppm -f 1 -l 1 -png -singlefile "$empty_pdf" "$artifacts/relatorio-comissao-financeiro-21-vazio-pdf-render" >/dev/null 2>&1
pages="$(pdfinfo "$pdf" | awk '/^Pages:/ { print $2 }')"
[[ "$pages" =~ ^[1-9][0-9]*$ ]] || { dev_error "PDF REL-21 sem páginas válidas."; exit 1; }
grep -Fq "'=1+1 QA21_FORMULA" "$csv" || { dev_error "CSV REL-21 não neutralizou fórmula."; exit 1; }

node - "$counts" "$persisted_values" <<'JS'
const fs = require('node:fs');
const evidence = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const persisted = JSON.parse(process.argv[3]);
const open = evidence.empresaA?.aberta;
const paid = evidence.empresaA?.liquidada;
if (!open || !paid || Number(open.comissao) !== 100 || Number(open.baseCalculo) !== 1000
  || open.situacao !== 'EM ABERTO' || Number(paid.comissao) !== 80
  || paid.situacao !== 'LIQUIDADO' || evidence.empresaB?.linhas !== 0
  || Number(evidence.empresaB?.empresaId) !== 2
  || Number(persisted.aberta.base) !== Number(open.baseCalculo)
  || Number(persisted.aberta.comissao) !== Number(open.comissao)
  || Number(persisted.aberta.desconto) !== Number(open.desconto)
  || Boolean(persisted.aberta.paga) !== (open.situacao === 'LIQUIDADO')
  || Number(persisted.liquidada.comissao) !== Number(paid.comissao)
  || Boolean(persisted.liquidada.paga) !== (paid.situacao === 'LIQUIDADO')
  || Number(persisted.volumeRows) !== 20001
  || Number(evidence.performance?.volumeLimitStatus) !== 400
  || Number(evidence.performance?.volumeRows) !== 20001
  || Number(evidence.performance?.elapsedMs) <= 0) {
  throw new Error(`Evidência API/PostgreSQL/tenant/volume divergente: ${JSON.stringify({ evidence, persisted })}`);
}
console.log(`[dev] REL-21 API/PostgreSQL: aberto e liquidado conciliados; volume ${persisted.volumeRows} recusado com HTTP 400 em ${evidence.performance.elapsedMs} ms; empresa B isolada.`);
JS

dev_log "REL-21 direcionado validado; fixtures serão removidas pelo trap de limpeza."
