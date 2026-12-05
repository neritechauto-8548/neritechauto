#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEV_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
export DEV_ENV_FILE="$DEV_ROOT/.dev/codex-cloud-runtime.env"
source "$SCRIPT_DIR/common.sh"
export JAVA_TOOL_OPTIONS='-Xms128m -Xmx1024m'
export NODE_OPTIONS='--max-old-space-size=2048'
reuse_compiled_backend=0
while (($#)); do
  case "$1" in
    --reuse-compiled-backend) reuse_compiled_backend=1 ;;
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
  dev_error "REL-20 só pode executar fixtures no PostgreSQL DEV nerisys."
  exit 1
}

if command -v mvn >/dev/null 2>&1 && dev_maven_is_supported "$(command -v mvn)"; then
  maven_bin="$(command -v mvn)"
elif dev_maven_is_supported "$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"; then
  maven_bin="$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"
elif dev_maven_is_supported /workspace/.tools/maven/bin/mvn; then
  maven_bin=/workspace/.tools/maven/bin/mvn
else
  dev_error "Maven 3.9+ necessário para os testes direcionados REL-20."
  exit 1
fi

run_psql() {
  PGPASSWORD="$DATABASE_PASSWORD_DEV" psql -h 127.0.0.1 -p 5434 -U "$DATABASE_USERNAME_DEV" \
    -d nerisys -X -v ON_ERROR_STOP=1 "$@"
}

marker_count() {
  run_psql -Atc "select
    (select count(*) from status_os where codigo like 'QA20\\_%' escape '\\') +
    (select count(*) from ordens_servico where numero_os like 'QA20\\_%' escape '\\') +
    (select count(*) from itens_os_servicos where descricao like '%QA20%')"
}

backend_jar="$DEV_ROOT/backend/target/saas-0.0.1-SNAPSHOT.jar"
controller="$DEV_ROOT/backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioComissaoMovimentacaoController.java"
template="$DEV_ROOT/backend/src/main/resources/reports/comissao_movimentacao.jrxml"
if (( reuse_compiled_backend )); then
  [[ -s "$backend_jar" && ! "$controller" -nt "$backend_jar" && ! "$template" -nt "$backend_jar" ]] || {
    dev_error "O jar existente não contém as fontes REL-20 atuais; remova --reuse-compiled-backend."
    exit 1
  }
  dev_log "Reutilizando compilação backend REL-20 e o teste Jasper aprovado sem repetição."
else
  build_started_at=$SECONDS
  "$maven_bin" -q -Dmaven.repo.local="$DEV_RUNTIME_DIR/tools/maven-repository" \
    -f "$DEV_ROOT/backend/pom.xml" -Dtest=RelatorioComissaoMovimentacaoJasperTemplateTest test
  dev_log_duration "JUnit Jasper direcionado REL-20" "$build_started_at"

  package_started_at=$SECONDS
  "$maven_bin" -q -Dmaven.repo.local="$DEV_RUNTIME_DIR/tools/maven-repository" \
    -f "$DEV_ROOT/backend/pom.xml" -DskipTests package
  dev_log_duration "compilação incremental backend REL-20" "$package_started_at"
fi

restart_backend_for_new_jar() {
  local pid_file="$DEV_RUNTIME_DIR/backend.pid"
  local jar="$DEV_ROOT/backend/target/saas-0.0.1-SNAPSHOT.jar"
  local pid args state attempt
  [[ -s "$pid_file" ]] || {
    dev_error "O backend precisa ser atualizado, mas não há PID gerenciado para reinício seguro; processo preservado."
    return 1
  }
  pid="$(<"$pid_file")"
  [[ "$pid" =~ ^[0-9]+$ && -r "/proc/$pid/cmdline" ]] || {
    dev_error "O PID gerenciado do backend não identifica um processo ativo; processo preservado."
    return 1
  }
  args="$(tr '\0' ' ' < "/proc/$pid/cmdline")"
  [[ "$args" == *"$jar"* && "$args" == *"--spring.profiles.active=dev"* ]] || {
    dev_error "O PID registrado não corresponde ao backend DEV esperado; processo preservado."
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
  dev_log "Backend DEV encerrado controladamente para carregar o jar atualizado."
}

if [[ "$controller" -nt "$backend_jar" || "$template" -nt "$backend_jar" ]]; then
  dev_error "O jar do backend não contém as fontes REL-20 compiladas."
  exit 1
fi
if [[ "$controller" -nt "$DEV_RUNTIME_DIR/backend.started" || "$template" -nt "$DEV_RUNTIME_DIR/backend.started" ]]; then
  restart_backend_for_new_jar
  bash "$SCRIPT_DIR/start.sh" --codex-cloud --saas-only
  touch "$DEV_RUNTIME_DIR/backend.started"
fi
if ! bash "$SCRIPT_DIR/health.sh" --codex-cloud --saas-only --postgres-ready; then
  dev_log "Health DEV identificou serviço indisponível; recuperando apenas os serviços DEV necessários."
  bash "$SCRIPT_DIR/start.sh" --codex-cloud --saas-only
fi
dev_wait_angular_sources \
  "$DEV_ROOT/FrontEnd/src/app/routes/relatorios/relatorio-comissao-movimentacao/relatorio-comissao-movimentacao.ts" \
  "$DEV_ROOT/FrontEnd/src/app/routes/relatorios/relatorio-comissao-movimentacao/relatorio-comissao-movimentacao.html" \
  "$DEV_ROOT/FrontEnd/src/app/routes/relatorios/relatorio-comissao-movimentacao/relatorio-comissao-movimentacao.scss" \
  "$DEV_ROOT/FrontEnd/src/app/routes/relatorios/relatorio-curva-abc/relatorio-curva-abc.html"

before="$(marker_count)"
[[ "$before" == 0 ]] || {
  dev_error "Marcadores REL-20 residuais encontrados; nada foi removido automaticamente."
  exit 1
}

fixture_created=0
cleanup() {
  local status="$1"
  trap - EXIT
  if (( fixture_created )); then
    run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo20-limpar.sql" || status=1
    fixture_created=0
    local remaining
    remaining="$(marker_count)" || status=1
    if [[ -z "${remaining:-}" || "$remaining" != 0 ]]; then
      dev_error "Limpeza REL-20 deixou resíduos: ${remaining:-desconhecido}."
      status=1
    else
      dev_log "Limpeza PostgreSQL REL-20 confirmada: nenhum marcador restante."
    fi
  fi
  exit "$status"
}
trap 'cleanup $?' EXIT

fixture_started_at=$SECONDS
run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo20-criar.sql"
fixture_created=1
persisted_count="$(run_psql -Atc "select count(*) from itens_os_servicos i join ordens_servico os on os.id=i.ordem_servico_id where os.numero_os like 'QA20\\_%' escape '\\'")"
[[ "$persisted_count" == 6 ]] || { dev_error "Fixture REL-20 incompleta: esperados 6 itens persistidos, encontrados $persisted_count."; exit 1; }
dev_log_duration "criação e verificação da fixture REL-20" "$fixture_started_at"

playwright_started_at=$SECONDS
bash "$SCRIPT_DIR/test.sh" --codex-cloud --saas-only --skip-stripe-health \
  --grep 'Relatório Comissão por movimentação'
dev_log_duration "Playwright direcionado REL-20" "$playwright_started_at"

artifacts="$DEV_ROOT/FrontEnd/playwright/artifacts"
pdf="$artifacts/relatorio-comissao-movimentacao-20.pdf"
pdf_vazio="$artifacts/relatorio-comissao-movimentacao-20-vazio.pdf"
csv="$artifacts/relatorio-comissao-movimentacao-20.csv"
counts="$artifacts/relatorio-comissao-movimentacao-20-counts.json"
[[ -s "$pdf" && -s "$pdf_vazio" && -s "$csv" && -s "$counts" ]] || {
  dev_error "Evidências de exportação REL-20 incompletas."
  exit 1
}
pdf_text="$(pdftotext -layout "$pdf" -)"
pdftoppm -f 1 -l 1 -png -singlefile "$pdf" "$artifacts/relatorio-comissao-movimentacao-20-pdf-render" >/dev/null 2>&1
company_name="$(run_psql -Atc "select coalesce(nullif(trim(nome_fantasia),''), razao_social) from empresa where id=1")"
vehicle_plate="$(run_psql -Atc "select placa from veiculos where empresa_id=1 order by id limit 1")"
[[ "$pdf_text" == *"$company_name"* \
   && "$pdf_text" == *"QA20_A_FECHADA"* \
   && "$pdf_text" == *"=1+1 QA20_FORMULA"* \
   && "$pdf_text" == *"$vehicle_plate"* \
   && "$pdf_text" == *"1,00"* \
   && "$pdf_text" == *"12,00"* \
   && "$pdf_text" == *"R$ 100,00"* \
   && "$pdf_text" == *"R$ 150,00"* ]] || {
  dev_error "PDF REL-20 não confirmou empresa, itens, neutralização visual ou valores pt-BR."
  exit 1
}
empty_pdf_text="$(pdftotext -layout "$pdf_vazio" -)"
[[ "$empty_pdf_text" == *"$company_name"* && "$empty_pdf_text" == *"Nenhuma comissão persistida encontrada"* ]] || {
  dev_error "PDF REL-20 vazio não exibiu empresa e mensagem de ausência de dados."
  exit 1
}
pdftoppm -f 1 -l 1 -png -singlefile "$pdf_vazio" "$artifacts/relatorio-comissao-movimentacao-20-vazio-pdf-render" >/dev/null 2>&1
[[ -s "$artifacts/relatorio-comissao-movimentacao-20-pdf-render.png" \
   && -s "$artifacts/relatorio-comissao-movimentacao-20-vazio-pdf-render.png" ]] || {
  dev_error "Renderização visual de um dos PDFs REL-20 não foi gerada."
  exit 1
}
grep -Fq "'=1+1 QA20_FORMULA" "$csv" || { dev_error "CSV REL-20 não neutralizou fórmula."; exit 1; }
pages="$(pdfinfo "$pdf" | awk '/^Pages:/ { print $2 }')"
[[ "$pages" -ge 1 ]] || { dev_error "PDF REL-20 sem páginas."; exit 1; }

persisted_closed="$(run_psql -Atc "select count(*)::text || '|' || coalesce(sum(i.quantidade),0)::text || '|' || coalesce(sum(i.valor_final),0)::text || '|' || coalesce(sum(i.comissao_valor),0)::text from itens_os_servicos i join ordens_servico os on os.id=i.ordem_servico_id where os.empresa_id=1 and os.numero_os='QA20_A_FECHADA'")"
node - "$counts" "$persisted_closed" <<'JS'
const fs = require('node:fs');
const [file, persisted] = process.argv.slice(2);
const evidence = JSON.parse(fs.readFileSync(file, 'utf8'));
const row = evidence.empresaA?.fechada;
const [count, quantity, base, commission] = persisted.split('|').map(Number);
if (!row || Number(row.quantidade) !== quantity || Number(row.valorBase) !== base
  || Number(row.comissao) !== commission || Number(row.percentual) !== 12
  || count !== 2 || quantity !== 3 || base !== 250 || commission !== 30) {
  throw new Error(`API x PostgreSQL divergente: ${JSON.stringify({ row, count, quantity, base, commission })}`);
}
console.log('[dev] REL-20 persistência PostgreSQL confirmada: 2 itens, quantidade 3, base 250, comissão 30, percentual 12%.');
JS

dev_log "REL-20 direcionado validado; fixtures serão removidas pelo trap de limpeza."
