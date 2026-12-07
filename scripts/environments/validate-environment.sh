#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEV_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
environment="${1:-dev}"
mode="${2:-run}"
case "$environment" in dev|hml|prd) ;; *) printf 'Ambiente inválido; use dev, hml ou prd.\n' >&2; exit 2 ;; esac
file="$DEV_ROOT/environments/$environment/.env"
[[ "$mode" == "example" ]] && file="$DEV_ROOT/environments/$environment/.env.example"
[[ -f "$file" ]] || { printf 'Arquivo ausente: %s\n' "$file" >&2; exit 1; }

value_of() {
  local key="$1"
  awk -v key="$key" 'BEGIN{FS="="} $0 !~ /^[[:space:]]*#/ && $1==key {sub(/^[^=]*=/, ""); gsub(/^["'"']|["'"']$/, ""); print; exit}' "$file"
}
profile="$(value_of SPRING_PROFILES_ACTIVE)"
expected="$environment"
[[ "$environment" == "prd" ]] && expected=prod
[[ "$(value_of APP_ENV)" == "$environment" && "$profile" == "$expected" ]] || {
  printf 'APP_ENV/Spring profile não correspondem a %s.\n' "$environment" >&2; exit 1;
}
if [[ "$mode" == "example" ]]; then
  printf 'EXAMPLE=%s; markers valid; no credentials loaded.\n' "$environment"
  exit 0
fi
if [[ "$environment" != "dev" ]]; then
  printf '%s está bloqueado para execução local até provisionar configuração própria.\n' "$environment" >&2
  exit 2
fi

export NERITECH_ENVIRONMENT=dev
export DEV_ENV_FILE="$file"
source "$DEV_ROOT/scripts/dev/common.sh"
dev_load_env
dev_validate_database_target
