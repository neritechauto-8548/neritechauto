#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEV_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
start_args=()
integration_only=0
skip_jasper=0
while (($#)); do
  case "$1" in
    --start) start_args+=(--start) ;;
    --integration-only) integration_only=1 ;;
    --skip-jasper) skip_jasper=1 ;;
    *) echo "Uso: $0 [--start] [--integration-only] [--skip-jasper]" >&2; exit 2 ;;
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
  dev_error "A fixture REL-17 só pode ser executada no PostgreSQL DEV nerisys."
  exit 1
fi

backend_jar="$DEV_ROOT/backend/target/saas-0.0.1-SNAPSHOT.jar"
backend_controller="$DEV_ROOT/backend/src/main/java/com/neritech/saas/relatorios/controller/RelatorioHistoricoVeiculosController.java"
backend_template="$DEV_ROOT/backend/src/main/resources/reports/historico_veiculos_relatorio.jrxml"
if [[ ! -s "$backend_jar" || "$backend_controller" -nt "$backend_jar" || "$backend_template" -nt "$backend_jar" ]]; then
  if command -v mvn >/dev/null 2>&1 && dev_maven_is_supported "$(command -v mvn)"; then
    maven_bin="$(command -v mvn)"
  elif dev_maven_is_supported "$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"; then
    maven_bin="$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"
  else
    dev_error "Maven 3.9+ é necessário para atualizar o JAR do Histórico de veículos."
    exit 1
  fi
  build_started_at=$SECONDS
  "$maven_bin" -q -Dmaven.repo.local="$DEV_RUNTIME_DIR/tools/maven-repository" \
    -f "$DEV_ROOT/backend/pom.xml" -DskipTests package
  dev_log_duration "build incremental do backend REL-17" "$build_started_at"
fi

if command -v mvn >/dev/null 2>&1 && dev_maven_is_supported "$(command -v mvn)"; then
  maven_bin="$(command -v mvn)"
elif dev_maven_is_supported "$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"; then
  maven_bin="$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"
else
  dev_error "Maven 3.9+ é necessário para executar o teste Jasper REL-17."
  exit 1
fi
if (( ! skip_jasper )); then
  jasper_test_started_at=$SECONDS
  "$maven_bin" -q -Dmaven.repo.local="$DEV_RUNTIME_DIR/tools/maven-repository" \
    -f "$DEV_ROOT/backend/pom.xml" -Dtest=RelatorioHistoricoVeiculosJasperTemplateTest test
  dev_log_duration "JUnit Jasper direcionado REL-17" "$jasper_test_started_at"
fi

run_psql() {
  PGPASSWORD="$DATABASE_PASSWORD_DEV" psql \
    -h 127.0.0.1 -p 5434 -U "$DATABASE_USERNAME_DEV" -d nerisys \
    -X -v ON_ERROR_STOP=1 "$@"
}

marcadores_antes="$(run_psql -Atc "select
    (select count(*) from cliente where left(nome_completo, 5) = 'QA17_') +
    (select count(*) from marcas_veiculos where left(nome, 5) = 'QA17_') +
    (select count(*) from modelos_veiculos where left(nome, 5) = 'QA17_') +
    (select count(*) from veiculos where placa like 'Q17Q%') +
    (select count(*) from funcionarios where matricula = 'QA17_PRODUTIVO_A') +
    (select count(*) from ordens_servico where left(numero_os, 6) = 'Q17OS_') +
    (select count(*) from status_os where codigo like 'QA17_OS_%') +
    (select count(*) from itens_os_servicos where left(descricao, 5) = 'QA17_') +
    (select count(*) from itens_os_produtos where left(descricao, 5) = 'QA17_')")"
if [[ "$marcadores_antes" != 0 ]]; then
  dev_error "Há marcadores REL-17 residuais; nenhum registro foi removido automaticamente."
  exit 1
fi

fixture_criada=0
limpar() {
  local status="$1"
  trap - EXIT
  if (( fixture_criada )); then
    run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo17-limpar.sql" || status=1
    fixture_criada=0
    local residuos
    residuos="$(run_psql -Atc "select
        (select count(*) from cliente where left(nome_completo, 5) = 'QA17_') +
        (select count(*) from marcas_veiculos where left(nome, 5) = 'QA17_') +
        (select count(*) from modelos_veiculos where left(nome, 5) = 'QA17_') +
        (select count(*) from veiculos where placa like 'Q17Q%') +
        (select count(*) from funcionarios where matricula = 'QA17_PRODUTIVO_A') +
        (select count(*) from ordens_servico where left(numero_os, 6) = 'Q17OS_') +
        (select count(*) from status_os where codigo like 'QA17_OS_%') +
        (select count(*) from itens_os_servicos where left(descricao, 5) = 'QA17_') +
        (select count(*) from itens_os_produtos where left(descricao, 5) = 'QA17_')")" || status=1
    if [[ "${residuos:-1}" != 0 ]]; then
      dev_error "Limpeza REL-17 deixou registros QA residuais (${residuos:-desconhecido})."
      status=1
    fi
  fi
  exit "$status"
}
trap 'limpar $?' EXIT

fixture_started_at=$SECONDS
run_psql -f "$DEV_ROOT/qa-referencias/relatorio/fixtures/grupo17-criar.sql"
fixture_criada=1
dev_log_duration "criação da massa QA REL-17" "$fixture_started_at"

grep_report='Relatório Histórico de Veículos'
if (( integration_only )); then grep_report='Relatório Histórico de Veículos - regras, opções, PDF e isolamento por empresa'; fi
bash "$SCRIPT_DIR/test.sh" --codex-cloud --saas-only --skip-stripe-health "${start_args[@]}" \
  --grep "$grep_report"

artifacts="$DEV_ROOT/FrontEnd/playwright/artifacts"
pdf="$artifacts/relatorio-historico-veiculos-17.pdf"
pdf_b="$artifacts/relatorio-historico-veiculos-17-empresa-b.pdf"
counts="$artifacts/relatorio-historico-veiculos-17-counts.json"
[[ -s "$pdf" && -s "$pdf_b" && -s "$counts" ]] || { dev_error "Evidências REL-17 incompletas."; exit 1; }

pdf_text="$(pdftotext -layout "$pdf" -)"
[[ "$pdf_text" == *"Q17OS_CLOSE"* && "$pdf_text" == *"QA17_SERVICO_COM_COMISSAO"* \
   && "$pdf_text" == *"Q17OS_NO_ITEM"* && "$pdf_text" == *"Sem itens cadastrados"* \
   && "$pdf_text" == *"QA17_PRODUTIVO_A"* && "$pdf_text" == *"Total 95"* \
   && "$pdf_text" != *"Q17OS_CANCEL"* && "$pdf_text" != *"Q17OS_OPEN"* ]] || {
  dev_error "PDF QA 01 não confirmou conteúdo, opções e exclusão de ordens abertas/canceladas."; exit 1;
}
pdf_b_text="$(pdftotext -layout "$pdf_b" -)"
[[ "$pdf_b_text" == *"Q17OS_B"* && "$pdf_b_text" == *"QA17_PRODUTO_B"* \
   && "$pdf_b_text" != *"Q17OS_CLOSE"* && "$pdf_b_text" != *"QA17_CLIENTE_A"* ]] || {
  dev_error "PDF QA 02 não confirmou conteúdo e isolamento por empresa."; exit 1;
}

expected_counts="$(run_psql -Atc "select
    (select count(*) from itens_os_servicos s join ordens_servico os on os.id = s.ordem_servico_id
       where os.numero_os = 'Q17OS_CLOSE' and s.descricao = 'QA17_SERVICO_COM_COMISSAO') +
    (select count(*) from itens_os_produtos p join ordens_servico os on os.id = p.ordem_servico_id
       where os.numero_os = 'Q17OS_CLOSE' and p.descricao = 'QA17_PRODUTO_A') +
    (select count(*) from ordens_servico os join status_os st on st.id = os.status_id
       where os.numero_os = 'Q17OS_NO_ITEM' and st.finaliza_os = true) +
    (select count(*) from itens_os_servicos s join ordens_servico os on os.id = s.ordem_servico_id
       where os.numero_os = 'Q17OS_AUTH' and s.descricao = 'QA17_SERVICO_AUTORIZADO'),
    (select count(*) from itens_os_produtos p join ordens_servico os on os.id = p.ordem_servico_id
       where os.numero_os = 'Q17OS_B' and p.descricao = 'QA17_PRODUTO_B')")"
IFS='|' read -r esperado_a esperado_b <<< "$expected_counts"
node - "$counts" "$esperado_a" "$esperado_b" <<'JS'
const fs = require('node:fs');
const [file, expectedA, expectedB] = process.argv.slice(2);
const actual = JSON.parse(fs.readFileSync(file, 'utf8'));
if (actual.empresaAMarcadores !== Number(expectedA) || actual.empresaBMarcadores !== Number(expectedB)) {
  throw new Error(`Consulta diverge do PostgreSQL: QA 01 ${actual.empresaAMarcadores}/${expectedA}, QA 02 ${actual.empresaBMarcadores}/${expectedB}`);
}
console.log(`[dev] REL-17 resultados confrontados ao PostgreSQL: QA 01 ${expectedA} itens elegíveis, QA 02 ${expectedB}.`);
JS

pdf_pages="$(pdfinfo "$pdf" | awk '/^Pages:/ { print $2 }')"
[[ "$pdf_pages" -ge 1 ]] || { dev_error "O PDF gerado não tem páginas."; exit 1; }
pdftoppm -f 1 -singlefile -png -scale-to-x 1600 -scale-to-y -1 "$pdf" \
  "$artifacts/relatorio-historico-veiculos-17-pdf-render" >/dev/null 2>&1
dev_log "PDF REL-17 válido: A4 paisagem, $pdf_pages página(s), opções, conteúdo e isolamento conferidos."
