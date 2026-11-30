#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/common.sh"
dev_use_java21
if [[ "${1:-}" != "--confirm-dev-qa" || $# -ne 1 ]]; then
  dev_error "Uso: bash scripts/dev/seed.sh --confirm-dev-qa (cria dados QA fictícios sem apagar dados)."
  exit 2
fi
dev_load_env
dev_validate_database_target
[[ -n "${NERITECH_QA_ADMIN_EMAIL:-}" && -n "${NERITECH_QA_ADMIN_PASSWORD:-}" ]] || {
  dev_error "Configure NERITECH_QA_ADMIN_EMAIL e NERITECH_QA_ADMIN_PASSWORD antes do seed."; exit 1;
}
[[ -s "$DEV_ROOT/backend/target/saas-0.0.1-SNAPSHOT.jar" ]] || {
  dev_error "Backend compilado ausente; execute bash scripts/dev/setup.sh."; exit 1;
}

cd "$DEV_ROOT/backend"
java -jar target/saas-0.0.1-SNAPSHOT.jar \
  --spring.profiles.active=dev \
  --spring.main.web-application-type=none \
  --spring.task.scheduling.enabled=false \
  --neritech.seed.enabled=true \
  --neritech.flyway.migrate-enabled=false \
  --assinatura.reconciliacao.enabled=false \
  --neritech.backoffice.catalogo.importacoes.enabled=false
dev_log "Seed QA idempotente finalizado; contas e dados preexistentes foram preservados."
