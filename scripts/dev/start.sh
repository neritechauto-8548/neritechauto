#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
codex_cloud=0
saas_only=0
for argument in "$@"; do
  case "$argument" in
    --codex-cloud) codex_cloud=1 ;;
    --saas-only) saas_only=1 ;;
    *) printf '[dev] ERRO: opção desconhecida: %s.\n' "$argument" >&2; exit 2 ;;
  esac
done
if (( codex_cloud )); then export DEV_ENV_FILE=/dev/null; fi
source "$SCRIPT_DIR/common.sh"
dev_use_java21
dev_use_node22
dev_load_env
if (( codex_cloud )); then
  dev_ensure_codex_postgres
  dev_ensure_qa_credentials
fi
dev_validate_database_target
dev_init_runtime

port_open() {
  python3 - "$1" <<'PY'
import socket, sys
with socket.socket() as sock:
    sock.settimeout(0.4)
    try: sock.connect(("127.0.0.1", int(sys.argv[1])))
    except OSError: raise SystemExit(1)
PY
}

process_matches() {
  local pid="$1" marker="$2"
  [[ "$pid" =~ ^[0-9]+$ && -r "/proc/$pid/cmdline" ]] \
    && tr '\0' ' ' < "/proc/$pid/cmdline" | grep -Fq -- "$marker"
}

service_responds_as_expected() {
  local name="$1" url="$2" body
  body="$(curl -fsS --max-time 4 "$url" 2>/dev/null)" || return 1
  case "$name" in
    backend)
      printf '%s' "$body" | python3 -c 'import json,sys; value=json.load(sys.stdin); sys.exit(0 if value.get("status")=="UP" else 1)' 2>/dev/null
      ;;
    frontend-angular)
      [[ "${body,,}" == *"<app-root"* && "${body,,}" == *"main.js"* ]]
      ;;
    *) return 1 ;;
  esac
}

start_service() {
  local name="$1" port="$2" marker="$3" url="$4" log="$5" workdir="$6"
  shift 6
  local pid_file="$DEV_RUNTIME_DIR/$name.pid"
  if [[ -s "$pid_file" ]] && process_matches "$(<"$pid_file")" "$marker"; then
    dev_log "Reutilizando serviço DEV gerenciado: $name."
    dev_wait_for_url "$url" 180 || { dev_error "Serviço $name não ficou pronto; consulte o log privado em $log."; return 1; }
    return 0
  fi
  rm -f "$pid_file"
  if port_open "$port"; then
    if dev_wait_for_url "$url" 3 && service_responds_as_expected "$name" "$url"; then
      dev_log "Reutilizando serviço DEV compatível na porta $port; processo preservado e não gerenciado por este PID file: $name."
      return 0
    fi
    dev_error "A porta $port já está ocupada por processo que não foi iniciado por scripts/dev; nenhum processo foi encerrado."
    return 1
  fi
  (cd "$workdir"; nohup env "$@" > "$log" 2>&1 < /dev/null & echo $! > "$pid_file")
  if ! dev_wait_for_url "$url" 180; then
    dev_error "Serviço $name não ficou pronto; consulte o log privado em $log."
    return 1
  fi
  dev_log "Serviço DEV iniciado: $name (porta $port)."
}

jar="$DEV_ROOT/backend/target/saas-0.0.1-SNAPSHOT.jar"
[[ -s "$jar" ]] || { dev_error "Backend compilado ausente; execute bash scripts/dev/setup.sh."; exit 1; }
required_frontends=("$DEV_ROOT/FrontEnd/node_modules/@angular/cli/bin/ng.js")
if (( ! saas_only )); then
  required_frontends+=(
    "$DEV_ROOT/landpage/node_modules/next/dist/bin/next"
    "$DEV_ROOT/PortalCliente/node_modules/next/dist/bin/next"
    "$DEV_ROOT/Backoffice/node_modules/next/dist/bin/next"
  )
fi
for required in "${required_frontends[@]}"; do
  [[ -f "$required" ]] || { dev_error "Dependência ausente: $required. Execute bash scripts/dev/setup.sh."; exit 1; }
done

if (( codex_cloud )); then
  "$SCRIPT_DIR/migrate.sh" --confirm-dev --codex-cloud
fi

backend_runtime_args=(java -jar "$jar" --spring.profiles.active=dev)
if (( codex_cloud )); then
  backend_runtime_args+=(
    --spring.task.scheduling.enabled=false
    --assinatura.reconciliacao.enabled=false
    --neritech.seed.enabled=true
  )
fi
start_service backend 8080 "$jar" http://127.0.0.1:8080/api/actuator/health/readiness "$DEV_RUNTIME_DIR/backend.log" "$DEV_ROOT" \
  "${backend_runtime_args[@]}"
start_service frontend-angular 4200 "@angular/cli/bin/ng.js" http://127.0.0.1:4200/auth/login "$DEV_RUNTIME_DIR/angular.log" "$DEV_ROOT/FrontEnd" \
  NERITECH_LOCAL_API_URL=http://127.0.0.1:8080 node "$DEV_ROOT/FrontEnd/node_modules/@angular/cli/bin/ng.js" \
  serve --configuration=development --host 0.0.0.0 --port 4200
if (( ! saas_only )); then
  start_service frontend-landing 3000 "landpage/node_modules/next/dist/bin/next" http://127.0.0.1:3000 "$DEV_RUNTIME_DIR/landing.log" "$DEV_ROOT/landpage" \
    BACKEND_API_URL=http://127.0.0.1:8080/api NEXT_PUBLIC_BACKEND_API_URL=http://127.0.0.1:8080/api \
    node "$DEV_ROOT/landpage/node_modules/next/dist/bin/next" dev --hostname 0.0.0.0 --port 3000
  start_service frontend-portal 3001 "PortalCliente/node_modules/next/dist/bin/next" http://127.0.0.1:3001 "$DEV_RUNTIME_DIR/portal.log" "$DEV_ROOT/PortalCliente" \
    PORTAL_BACKEND_URL=http://127.0.0.1:8080/api \
    node "$DEV_ROOT/PortalCliente/node_modules/next/dist/bin/next" dev --hostname 0.0.0.0 --port 3001
  start_service frontend-backoffice 3002 "Backoffice/node_modules/next/dist/bin/next" http://127.0.0.1:3002 "$DEV_RUNTIME_DIR/backoffice.log" "$DEV_ROOT/Backoffice" \
    NEXT_PUBLIC_BACKOFFICE_API_URL=http://127.0.0.1:8080/api \
    node "$DEV_ROOT/Backoffice/node_modules/next/dist/bin/next" dev --hostname 0.0.0.0 --port 3002
fi

health_args=()
(( codex_cloud )) && health_args+=(--codex-cloud)
(( saas_only )) && health_args+=(--saas-only)
"$SCRIPT_DIR/health.sh" "${health_args[@]}"
if (( saas_only )); then
  dev_log "DEV SaaS disponível: Angular :4200 e API :8080."
else
  dev_log "DEV disponível: Angular :4200, Landing :3000, Portal :3001, Backoffice :3002 e API :8080."
fi
