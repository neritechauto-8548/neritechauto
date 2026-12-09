#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
test_script_started_at=$SECONDS
codex_cloud=0
saas_only=0
backoffice_only=0
skip_stripe_health=0
start_environment=0
show_list=0
mode=all
playwright_args=()
for argument in "$@"; do
  case "$argument" in
    --codex-cloud) codex_cloud=1 ;;
    --saas-only) saas_only=1; mode=saas ;;
    --backoffice-only) backoffice_only=1; mode=backoffice ;;
    --skip-stripe-health) skip_stripe_health=1 ;;
    --start) start_environment=1 ;;
    --list) show_list=1 ;;
    *) playwright_args+=("$argument") ;;
  esac
done
if (( saas_only && backoffice_only )); then
  printf '[dev] ERRO: --saas-only e --backoffice-only são modos exclusivos.\n' >&2
  exit 2
fi
if (( codex_cloud )); then export DEV_ENV_FILE="$SCRIPT_DIR/../../.dev/codex-cloud-runtime.env"; fi
source "$SCRIPT_DIR/common.sh"
dev_use_node22

if (( show_list )); then
  cd "$DEV_ROOT/FrontEnd"
  if [[ "$mode" != backoffice ]]; then
    dev_yarn playwright test --list --project=dev-admin-chromium "${playwright_args[@]}"
  fi
  if [[ "$mode" != saas ]]; then
    dev_yarn playwright test --config playwright.backoffice.dev.config.ts --list "${playwright_args[@]}"
  fi
  exit 0
fi

dev_load_env
service_args=()
(( codex_cloud )) && service_args+=(--codex-cloud)
(( saas_only )) && service_args+=(--saas-only)
[[ "$mode" == backoffice ]] && service_args+=(--backoffice-only)
service_check_started_at=$SECONDS
if (( start_environment )); then
  "$SCRIPT_DIR/start.sh" "${service_args[@]}"
  service_check_activity="startup e health DEV"
else
  "$SCRIPT_DIR/health.sh" "${service_args[@]}"
  service_check_activity="verificação dos serviços DEV"
fi
dev_log_duration "$service_check_activity" "$service_check_started_at"

if (( codex_cloud )); then dev_ensure_qa_credentials; fi
if [[ "$mode" != backoffice ]]; then
  [[ -n "${PLAYWRIGHT_DEV_ADMIN_USER:-}" && -n "${PLAYWRIGHT_DEV_ADMIN_PASSWORD:-}" ]] || {
    dev_error "Configure PLAYWRIGHT_DEV_ADMIN_USER/PASSWORD com conta autorizada da empresa QA antes de testar o DEV."; exit 1;
  }
  if (( ! skip_stripe_health )); then
    [[ "${PLAYWRIGHT_DEV_STRIPE_QA_COMPANY_ID:-}" =~ ^[1-9][0-9]*$ ]] || {
      dev_error "Configure PLAYWRIGHT_DEV_STRIPE_QA_COMPANY_ID com o ID reservado para testes Stripe."; exit 1;
    }
  fi
fi
if [[ "$mode" != saas ]]; then
  [[ -n "${PLAYWRIGHT_DEV_BACKOFFICE_USER:-}" \
    && -n "${PLAYWRIGHT_DEV_BACKOFFICE_PASSWORD:-}" ]] || {
    dev_error "Configure PLAYWRIGHT_DEV_BACKOFFICE_USER/PASSWORD com um administrador DEV provisionado."; exit 1;
  }
  if [[ -n "${BACKOFFICE_DEV_LOGIN_SEM_MFA_EMAIL:-}" \
    && "${BACKOFFICE_DEV_LOGIN_SEM_MFA_EMAIL,,}" == "${PLAYWRIGHT_DEV_BACKOFFICE_USER,,}" ]]; then
    export PLAYWRIGHT_DEV_BACKOFFICE_NO_MFA=true
  elif [[ -n "${PLAYWRIGHT_DEV_BACKOFFICE_TOTP_SECRET:-}" ]]; then
    export PLAYWRIGHT_DEV_BACKOFFICE_NO_MFA=false
  else
    dev_error "Forneça TOTP ou configure o login sem MFA restrito ao mesmo e-mail de QA, somente em DEV local."; exit 1;
  fi
fi

if (( ! skip_stripe_health )); then "$SCRIPT_DIR/stripe-health.sh"; fi

cd "$DEV_ROOT/FrontEnd"
status=0
if [[ "$mode" != backoffice ]]; then
  suite_started_at=$SECONDS
  dev_yarn playwright test --project=dev-admin-chromium "${playwright_args[@]}" || status=$?
  dev_log_duration "suíte Playwright SaaS" "$suite_started_at"
fi
if [[ "$mode" != saas ]]; then
  suite_started_at=$SECONDS
  dev_yarn playwright test --config playwright.backoffice.dev.config.ts "${playwright_args[@]}" || status=$?
  dev_log_duration "suíte Playwright Backoffice" "$suite_started_at"
fi
report_error=0
if [[ "$mode" != backoffice ]]; then
  report_path="$DEV_ROOT/FrontEnd/test-results/results.json"
  if [[ -f "$report_path" ]]; then
    node - "$report_path" "suíte SaaS" <<'JS'
const report = require(process.argv[2]);
const stats = report.stats ?? {};
console.log(`[dev] ${process.argv[3]}: ${stats.expected ?? 0} aprovados, ${stats.unexpected ?? 0} falhos, ${stats.skipped ?? 0} ignorados, ${stats.flaky ?? 0} instáveis.`);
JS
  else
    dev_error "Relatório Playwright da suíte SaaS não foi gerado."
    report_error=1
  fi
fi
if [[ "$mode" != saas ]]; then
  report_path="$DEV_ROOT/FrontEnd/test-results/backoffice-dev/results.json"
  if [[ -f "$report_path" ]]; then
    node - "$report_path" "suíte Backoffice" <<'JS'
const report = require(process.argv[2]);
const stats = report.stats ?? {};
console.log(`[dev] ${process.argv[3]}: ${stats.expected ?? 0} aprovados, ${stats.unexpected ?? 0} falhos, ${stats.skipped ?? 0} ignorados, ${stats.flaky ?? 0} instáveis.`);
JS
  else
    dev_error "Relatório Playwright da suíte Backoffice não foi gerado."
    report_error=1
  fi
fi
if (( report_error )) && [[ "$status" -eq 0 ]]; then status=1; fi
dev_log "Relatórios: FrontEnd/playwright-report/ e FrontEnd/test-results/."
dev_log_duration "execução total do test.sh" "$test_script_started_at"
exit "$status"
