#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/common.sh"
dev_load_env

[[ "${STRIPE_SECRET_KEY_DEV:-}" == sk_test_* && "${STRIPE_SECRET_KEY_DEV:-}" != sk_live_* ]] || {
  dev_error "A validação exige uma chave Stripe de teste; nenhuma chave foi exibida."; exit 1;
}
command -v curl >/dev/null || { dev_error "curl é necessário para validar a API Stripe."; exit 1; }

# Read-only request. Pass credentials through curl's stdin config rather than argv or logs.
if ! status="$(printf 'user = "%s:"\n' "$STRIPE_SECRET_KEY_DEV" \
    | curl --config - --silent --show-error --connect-timeout 10 --max-time 25 \
      --output /dev/null --write-out '%{http_code}' https://api.stripe.com/v1/account)"; then
  dev_error "Não foi possível conectar à API Stripe Sandbox; confira a egress para api.stripe.com."; exit 1
fi
if [[ "$status" != 2?? ]]; then
  dev_error "A API Stripe Sandbox respondeu HTTP $status; verifique credencial e acesso de leitura da conta."; exit 1
fi
dev_log "API Stripe Sandbox autenticada: HTTP $status (consulta somente leitura)."
