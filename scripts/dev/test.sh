#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/common.sh"
dev_use_node22

mode="all"
if [[ "${1:-}" == "--backoffice-only" ]]; then
  mode="backoffice"
  shift
fi

if [[ "${1:-}" == "--list" ]]; then
  cd "$DEV_ROOT/FrontEnd"
  list_args=("${@:2}")
  if [[ "$mode" != "backoffice" ]]; then
    dev_yarn playwright test --list --project=dev-admin-chromium "${list_args[@]}"
  fi
  if [[ "$mode" != "saas" ]]; then
    dev_yarn playwright test --config playwright.backoffice.dev.config.ts --list "${list_args[@]}"
  fi
  exit 0
fi
dev_load_env
if [[ "$mode" != "backoffice" ]]; then
  [[ -n "${PLAYWRIGHT_DEV_ADMIN_USER:-}" && -n "${PLAYWRIGHT_DEV_ADMIN_PASSWORD:-}" ]] || {
    dev_error "Configure PLAYWRIGHT_DEV_ADMIN_USER/PASSWORD com conta autorizada da empresa QA antes de testar o DEV compartilhado."; exit 1;
  }
  [[ "${PLAYWRIGHT_DEV_STRIPE_QA_COMPANY_ID:-}" =~ ^[1-9][0-9]*$ ]] || {
    dev_error "Configure PLAYWRIGHT_DEV_STRIPE_QA_COMPANY_ID com o ID da empresa QA reservada para faturamento Stripe."; exit 1;
  }
fi
if [[ "$mode" != "saas" ]]; then
  [[ -n "${PLAYWRIGHT_DEV_BACKOFFICE_USER:-}" \
    && -n "${PLAYWRIGHT_DEV_BACKOFFICE_PASSWORD:-}" \
    && -n "${PLAYWRIGHT_DEV_BACKOFFICE_TOTP_SECRET:-}" ]] || {
    dev_error "Configure PLAYWRIGHT_DEV_BACKOFFICE_USER/PASSWORD/TOTP_SECRET com uma conta administrativa DEV já provisionada."; exit 1;
  }
fi

"$SCRIPT_DIR/start.sh"
"$SCRIPT_DIR/stripe-health.sh"
cd "$DEV_ROOT/FrontEnd"
status=0
if [[ "$mode" != "backoffice" ]]; then
  dev_yarn playwright test --project=dev-admin-chromium "$@" || status=$?
fi
if [[ "$mode" != "saas" ]]; then
  dev_yarn playwright test --config playwright.backoffice.dev.config.ts "$@" || status=$?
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
