#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
codex_cloud=0
saas_only=0
skip_stripe_health=0
show_list=0
mode=all
playwright_args=()
for argument in "$@"; do
  case "$argument" in
    --codex-cloud) codex_cloud=1 ;;
    --saas-only) saas_only=1; mode=saas ;;
    --backoffice-only) mode=backoffice ;;
    --skip-stripe-health) skip_stripe_health=1 ;;
    --list) show_list=1 ;;
    *) playwright_args+=("$argument") ;;
  esac
done
if (( codex_cloud )); then export DEV_ENV_FILE=/dev/null; fi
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
if (( codex_cloud )); then
  dev_ensure_codex_postgres
  dev_ensure_qa_credentials
fi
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
    && -n "${PLAYWRIGHT_DEV_BACKOFFICE_PASSWORD:-}" \
    && -n "${PLAYWRIGHT_DEV_BACKOFFICE_TOTP_SECRET:-}" ]] || {
    dev_error "Configure PLAYWRIGHT_DEV_BACKOFFICE_USER/PASSWORD/TOTP_SECRET com um administrador DEV provisionado."; exit 1;
  }
fi

start_args=()
(( codex_cloud )) && start_args+=(--codex-cloud)
(( saas_only )) && start_args+=(--saas-only)
"$SCRIPT_DIR/start.sh" "${start_args[@]}"
if (( ! skip_stripe_health )); then "$SCRIPT_DIR/stripe-health.sh"; fi

cd "$DEV_ROOT/FrontEnd"
status=0
if [[ "$mode" != backoffice ]]; then
  dev_yarn playwright test --project=dev-admin-chromium "${playwright_args[@]}" || status=$?
fi
if [[ "$mode" != saas ]]; then
  dev_yarn playwright test --config playwright.backoffice.dev.config.ts "${playwright_args[@]}" || status=$?
fi
if [[ -f "$DEV_ROOT/FrontEnd/test-results/results.json" ]]; then
  node - "$DEV_ROOT/FrontEnd/test-results/results.json" <<'JS'
const report = require(process.argv[2]);
const stats = report.stats ?? {};
console.log(`[dev] Playwright: ${stats.expected ?? 0} aprovados, ${stats.unexpected ?? 0} falhos, ${stats.skipped ?? 0} ignorados, ${stats.flaky ?? 0} instáveis.`);
JS
else
  dev_error "Relatório Playwright não foi gerado."
  [[ "$status" -ne 0 ]] || status=1
fi
dev_log "Relatórios: FrontEnd/playwright-report/ e FrontEnd/test-results/."
exit "$status"
