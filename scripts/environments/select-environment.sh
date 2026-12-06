#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
environment="${1:-dev}"
case "$environment" in dev|hml|prd) ;; *) printf 'Ambiente inválido; use dev, hml ou prd.\n' >&2; exit 2 ;; esac
bash "$SCRIPT_DIR/validate-environment.sh" "$environment" example
printf 'SELECTED=%s; config=environments/%s/.env\n' "$environment" "$environment"
if [[ "$environment" == "dev" ]]; then
  printf 'EXECUTION=use bash scripts/dev/start.sh after validation.\n'
else
  printf 'EXECUTION=blocked; HML/PRD require their own provisioned configuration.\n'
fi
