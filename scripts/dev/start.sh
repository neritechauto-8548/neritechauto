#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/common.sh"
dev_use_java21
dev_use_node22
dev_load_env
dev_validate_database_target
command -v psql >/dev/null || { dev_error "psql não encontrado; instale PostgreSQL client tools antes de iniciar DEV."; exit 1; }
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

start_service() {
  local name="$1" port="$2" marker="$3" url="$4" log="$5"
  shift 5
  local pid_file="$DEV_RUNTIME_DIR/$name.pid"
  if [[ -s "$pid_file" ]] && process_matches "$(<"$pid_file")" "$marker"; then
    dev_log "Reutilizando serviço DEV gerenciado: $name."
    dev_wait_for_url "$url" 180 || { dev_error "Serviço $name não ficou pronto; consulte o log privado em $log."; return 1; }
    return 0
  fi
  rm -f "$pid_file"
  if port_open "$port"; then
    dev_error "A porta $port já está ocupada por processo que não foi iniciado por scripts/dev; nenhum processo foi encerrado."
    return 1
  fi
  (cd "$DEV_ROOT"; nohup env "$@" > "$log" 2>&1 < /dev/null & echo $! > "$pid_file")
  if ! dev_wait_for_url "$url" 180; then
    dev_error "Serviço $name não ficou pronto; consulte o log privado em $log."
    return 1
  fi
  dev_log "Serviço DEV iniciado: $name (porta $port)."
}

jar="$DEV_ROOT/backend/target/saas-0.0.1-SNAPSHOT.jar"
[[ -s "$jar" ]] || { dev_error "Backend compilado ausente; execute bash scripts/dev/setup.sh."; exit 1; }
for required in \
  "$DEV_ROOT/FrontEnd/node_modules/@angular/cli/bin/ng.js" \
  "$DEV_ROOT/landpage/node_modules/next/dist/bin/next" \
  "$DEV_ROOT/PortalCliente/node_modules/next/dist/bin/next" \
  "$DEV_ROOT/Backoffice/node_modules/next/dist/bin/next"; do
  [[ -f "$required" ]] || { dev_error "Dependência ausente: $required. Execute bash scripts/dev/setup.sh."; exit 1; }
done

start_service backend 8080 "$jar" http://127.0.0.1:8080/api/actuator/health/readiness "$DEV_RUNTIME_DIR/backend.log" \
  java -jar "$jar" --spring.profiles.active=dev
start_service frontend-angular 4200 "@angular/cli/bin/ng.js" http://127.0.0.1:4200/auth/login "$DEV_RUNTIME_DIR/angular.log" \
  NERITECH_LOCAL_API_URL=http://127.0.0.1:8080 node "$DEV_ROOT/FrontEnd/node_modules/@angular/cli/bin/ng.js" \
  serve --configuration=development --host 0.0.0.0 --port 4200
start_service frontend-landing 3000 "landpage/node_modules/next/dist/bin/next" http://127.0.0.1:3000 "$DEV_RUNTIME_DIR/landing.log" \
  BACKEND_API_URL=http://127.0.0.1:8080/api NEXT_PUBLIC_BACKEND_API_URL=http://127.0.0.1:8080/api \
  node "$DEV_ROOT/landpage/node_modules/next/dist/bin/next" dev --hostname 0.0.0.0 --port 3000
start_service frontend-portal 3001 "PortalCliente/node_modules/next/dist/bin/next" http://127.0.0.1:3001 "$DEV_RUNTIME_DIR/portal.log" \
  PORTAL_BACKEND_URL=http://127.0.0.1:8080/api \
  node "$DEV_ROOT/PortalCliente/node_modules/next/dist/bin/next" dev --hostname 0.0.0.0 --port 3001
start_service frontend-backoffice 3002 "Backoffice/node_modules/next/dist/bin/next" http://127.0.0.1:3002 "$DEV_RUNTIME_DIR/backoffice.log" \
  NEXT_PUBLIC_BACKOFFICE_API_URL=http://127.0.0.1:8080/api \
  node "$DEV_ROOT/Backoffice/node_modules/next/dist/bin/next" dev --hostname 0.0.0.0 --port 3002

"$SCRIPT_DIR/health.sh"
dev_log "DEV disponível: Angular :4200, Landing :3000, Portal :3001, Backoffice :3002 e API :8080."
