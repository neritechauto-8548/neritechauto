#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/common.sh"

stop_service() {
  local name="$1" marker="$2" pid_file="$DEV_RUNTIME_DIR/$1.pid"
  [[ -s "$pid_file" ]] || return 0
  local pid
  pid="$(<"$pid_file")"
  if ! [[ "$pid" =~ ^[0-9]+$ ]] || [[ ! -r "/proc/$pid/cmdline" ]]; then
    rm -f "$pid_file"
    return 0
  fi
  if ! tr '\0' ' ' < "/proc/$pid/cmdline" | grep -Fq -- "$marker"; then
    dev_error "PID registrado para $name não corresponde ao serviço esperado; processo preservado."
    rm -f "$pid_file"
    return 0
  fi
  kill -TERM "$pid" 2>/dev/null || true
  local attempt
  for attempt in $(seq 1 20); do
    [[ -r "/proc/$pid/cmdline" ]] || break
    sleep 1
  done
  if [[ -r "/proc/$pid/cmdline" ]] && tr '\0' ' ' < "/proc/$pid/cmdline" | grep -Fq -- "$marker"; then
    kill -KILL "$pid" 2>/dev/null || true
  fi
  rm -f "$pid_file"
  dev_log "Serviço DEV encerrado: $name."
}

for service in \
  "frontend-backoffice|Backoffice/node_modules/next/dist/bin/next" \
  "frontend-portal|PortalCliente/node_modules/next/dist/bin/next" \
  "frontend-landing|landpage/node_modules/next/dist/bin/next" \
  "frontend-angular|serve --configuration=development"; do
  IFS='|' read -r name marker <<< "$service"
  stop_service "$name" "$marker"
done
stop_service backend "$DEV_ROOT/backend/target/saas-0.0.1-SNAPSHOT.jar"
dev_log "Serviços de aplicação encerrados; o PostgreSQL e os dados não foram alterados."
