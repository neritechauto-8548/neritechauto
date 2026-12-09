#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
script_started_at=$SECONDS
codex_cloud=0
saas_only=0
backoffice_only=0
for argument in "$@"; do
  case "$argument" in
    --codex-cloud) codex_cloud=1 ;;
    --saas-only) saas_only=1 ;;
    --backoffice-only) backoffice_only=1 ;;
    *) printf '[dev] ERRO: opção desconhecida: %s.\n' "$argument" >&2; exit 2 ;;
  esac
done
if (( saas_only && backoffice_only )); then
  printf '[dev] ERRO: --saas-only e --backoffice-only são modos exclusivos.\n' >&2
  exit 2
fi
if (( codex_cloud )); then export DEV_ENV_FILE="$SCRIPT_DIR/../../.dev/codex-cloud-runtime.env"; fi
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
  local pid="$1" marker="$2" process_state
  [[ "$pid" =~ ^[0-9]+$ && -r "/proc/$pid/cmdline" ]] || return 1
  process_state="$(ps -p "$pid" -o stat= 2>/dev/null | awk '{print $1}')"
  [[ -n "$process_state" && "$process_state" != Z* ]] \
    && tr '\0' ' ' < "/proc/$pid/cmdline" | grep -Fq -- "$marker"
}

service_config_matches() {
  local name="$1" pid="$2" args
  [[ -r "/proc/$pid/cmdline" ]] || return 1
  args="$(tr '\0' ' ' < "/proc/$pid/cmdline")"
  case "$name" in
    backend)
      [[ "$args" == *"--spring.profiles.active=dev"* ]] || return 1
      if [[ -n "${BACKOFFICE_DEV_LOGIN_SEM_MFA_EMAIL:-}" ]]; then
        [[ "$args" == *"--server.address=127.0.0.1"* ]] \
          && tr '\0' '\n' < "/proc/$pid/environ" | grep -Fxq "BACKOFFICE_DEV_LOGIN_SEM_MFA_EMAIL=$BACKOFFICE_DEV_LOGIN_SEM_MFA_EMAIL"
      else
        [[ "$args" != *"--server.address=127.0.0.1"* ]] \
          && ! tr '\0' '\n' < "/proc/$pid/environ" | grep -Eq '^BACKOFFICE_DEV_LOGIN_SEM_MFA_EMAIL=.'
      fi
      ! tr '\0' '\n' < "/proc/$pid/environ" | grep -Eq '^BACKOFFICE_BOOTSTRAP_(NAME|EMAIL|PASSWORD|TOTP_SECRET)=.'
      ;;
    frontend-angular) [[ "$args" == *"serve --configuration=development"* && "$args" == *"--port 4200"* ]] ;;
    frontend-landing) [[ "$args" == *"dev --hostname 0.0.0.0 --port 3000"* ]] ;;
    frontend-portal) [[ "$args" == *"dev --hostname 0.0.0.0 --port 3001"* ]] ;;
    frontend-backoffice)
      [[ "$args" == *"dev --hostname 0.0.0.0 --port 3002"* ]] || return 1
      if [[ -n "${BACKOFFICE_DEV_LOGIN_SEM_MFA_EMAIL:-}" ]]; then
        tr '\0' '\n' < "/proc/$pid/environ" | grep -Fxq 'NEXT_PUBLIC_BACKOFFICE_DEV_LOGIN_SEM_MFA=true'
      else
        ! tr '\0' '\n' < "/proc/$pid/environ" | grep -Fxq 'NEXT_PUBLIC_BACKOFFICE_DEV_LOGIN_SEM_MFA=true'
      fi
      ;;
    *) return 1 ;;
  esac
}

service_responds_as_expected() {
  local name="$1" url="$2" body
  body="$(curl -fsS --max-time 4 "$url" 2>/dev/null)" || return 1
  case "$name" in
    backend)
      printf '%s' "$body" | python3 -c 'import json,sys; value=json.load(sys.stdin); status=value.get("status") or (value.get("data") or {}).get("status"); sys.exit(0 if status=="UP" else 1)' 2>/dev/null
      ;;
    frontend-angular)
      [[ "${body,,}" == *"<app-root"* && "${body,,}" == *"main.js"* ]]
      ;;
    frontend-landing|frontend-portal|frontend-backoffice)
      [[ -n "$body" ]]
      ;;
    *) return 1 ;;
  esac
}

port_process_matches() {
  local name="$1" port="$2" marker="$3" pids pid
  command -v ss >/dev/null 2>&1 || return 1
  pids="$(ss -lntp "( sport = :$port )" 2>/dev/null | sed -nE 's/.*pid=([0-9]+).*/\1/p' | sort -u)"
  [[ -n "$pids" ]] || return 1
  while IFS= read -r pid; do
    [[ -n "$pid" ]] || continue
    process_matches "$pid" "$marker" && service_config_matches "$name" "$pid" || return 1
  done <<< "$pids"
}

start_service() {
  local name="$1" port="$2" marker="$3" url="$4" log="$5" workdir="$6"
  shift 6
  local pid_file="$DEV_RUNTIME_DIR/$name.pid" service_started_at=$SECONDS service_pid=""
  if [[ -s "$pid_file" ]]; then service_pid="$(<"$pid_file")"; fi
  if [[ -n "$service_pid" ]] && process_matches "$service_pid" "$marker"; then
    if ! service_config_matches "$name" "$service_pid"; then
      dev_error "O processo gerenciado de $name não corresponde à configuração DEV esperada; processo preservado e não reutilizado."
      return 1
    fi
    if dev_wait_for_url "$url" 5 && service_responds_as_expected "$name" "$url"; then
      dev_log "Reutilizando serviço DEV gerenciado: $name."
      dev_log_duration "reutilização de $name" "$service_started_at"
      return 0
    fi
    if port_open "$port"; then
      dev_error "A porta $port do processo gerenciado de $name responde fora do health esperado; processo preservado. Consulte o log privado em $log."
      return 1
    fi
    dev_log "Processo DEV gerenciado de $name está sem health e sem porta ativa; solicitando encerramento controlado antes de reiniciar."
    kill -TERM "$service_pid" 2>/dev/null || true
    for _ in $(seq 1 15); do
      process_matches "$service_pid" "$marker" || break
      sleep 1
    done
    if process_matches "$service_pid" "$marker"; then
      dev_error "O processo DEV gerenciado de $name não encerrou após SIGTERM; processo preservado. Consulte o log privado em $log."
      return 1
    fi
    rm -f "$pid_file"
  fi
  rm -f "$pid_file"
  if port_open "$port"; then
    if port_process_matches "$name" "$port" "$marker" \
      && dev_wait_for_url "$url" 3 && service_responds_as_expected "$name" "$url"; then
      dev_log "Reutilizando serviço DEV compatível na porta $port; processo preservado e não gerenciado por este PID file: $name."
      dev_log_duration "verificação de $name" "$service_started_at"
      return 0
    fi
    dev_error "A porta $port está ocupada, mas processo/configuração/health não foram todos confirmados; nenhum processo foi encerrado."
    return 1
  fi
  (cd "$workdir"; nohup env "$@" > "$log" 2>&1 < /dev/null & echo $! > "$pid_file")
  if ! dev_wait_for_url "$url" 180; then
    dev_error "Serviço $name não ficou pronto; consulte o log privado em $log."
    return 1
  fi
  dev_log "Serviço DEV iniciado: $name (porta $port)."
  dev_log_duration "inicialização/health de $name" "$service_started_at"
}

jar="$DEV_ROOT/backend/target/saas-0.0.1-SNAPSHOT.jar"
[[ -s "$jar" ]] || { dev_error "Backend compilado ausente; execute bash scripts/dev/setup.sh."; exit 1; }
required_frontends=()
if (( ! backoffice_only )); then
  required_frontends+=("$DEV_ROOT/FrontEnd/node_modules/@angular/cli/bin/ng.js")
fi
if (( ! saas_only && ! backoffice_only )); then
  required_frontends+=(
    "$DEV_ROOT/landpage/node_modules/next/dist/bin/next"
    "$DEV_ROOT/PortalCliente/node_modules/next/dist/bin/next"
  )
fi
if (( ! saas_only )); then
  required_frontends+=("$DEV_ROOT/Backoffice/node_modules/next/dist/bin/next")
fi
for required in "${required_frontends[@]}"; do
  [[ -f "$required" ]] || { dev_error "Dependência ausente: $required. Execute bash scripts/dev/setup.sh."; exit 1; }
done

if (( codex_cloud )); then
  migration_started_at=$SECONDS
  "$SCRIPT_DIR/migrate.sh" --confirm-dev --codex-cloud --postgres-ready
  dev_log_duration "backup e validação Flyway" "$migration_started_at"
fi

backend_runtime_args=(java -jar "$jar" --spring.profiles.active=dev)
if [[ -n "${BACKOFFICE_DEV_LOGIN_SEM_MFA_EMAIL:-}" ]]; then
  backend_runtime_args+=(--server.address=127.0.0.1)
fi
if (( codex_cloud )); then
  backend_runtime_args+=(
    --spring.task.scheduling.enabled=false
    --assinatura.reconciliacao.enabled=false
    --neritech.seed.enabled=true
  )
fi
start_service backend 8080 "$jar" http://127.0.0.1:8080/api/actuator/health/readiness "$DEV_RUNTIME_DIR/backend.log" "$DEV_ROOT" \
  "${backend_runtime_args[@]}"
if (( ! backoffice_only )); then
  start_service frontend-angular 4200 "serve --configuration=development" http://127.0.0.1:4200/auth/login "$DEV_RUNTIME_DIR/angular.log" "$DEV_ROOT/FrontEnd" \
    NERITECH_LOCAL_API_URL=http://127.0.0.1:8080 node "$DEV_ROOT/FrontEnd/node_modules/@angular/cli/bin/ng.js" \
    serve --configuration=development --host 0.0.0.0 --port 4200
fi
if (( ! saas_only && ! backoffice_only )); then
  start_service frontend-landing 3000 "landpage/node_modules/next/dist/bin/next" http://127.0.0.1:3000 "$DEV_RUNTIME_DIR/landing.log" "$DEV_ROOT/landpage" \
    BACKEND_API_URL=http://127.0.0.1:8080/api NEXT_PUBLIC_BACKEND_API_URL=http://127.0.0.1:8080/api \
    node "$DEV_ROOT/landpage/node_modules/next/dist/bin/next" dev --hostname 0.0.0.0 --port 3000
  start_service frontend-portal 3001 "PortalCliente/node_modules/next/dist/bin/next" http://127.0.0.1:3001 "$DEV_RUNTIME_DIR/portal.log" "$DEV_ROOT/PortalCliente" \
    PORTAL_BACKEND_URL=http://127.0.0.1:8080/api \
    node "$DEV_ROOT/PortalCliente/node_modules/next/dist/bin/next" dev --hostname 0.0.0.0 --port 3001
fi
if (( ! saas_only )); then
  backoffice_env=(NEXT_PUBLIC_BACKOFFICE_API_URL=http://127.0.0.1:8080/api)
  if [[ -n "${BACKOFFICE_DEV_LOGIN_SEM_MFA_EMAIL:-}" ]]; then
    backoffice_env+=(NEXT_PUBLIC_BACKOFFICE_DEV_LOGIN_SEM_MFA=true)
  fi
  start_service frontend-backoffice 3002 "Backoffice/node_modules/next/dist/bin/next" http://127.0.0.1:3002 "$DEV_RUNTIME_DIR/backoffice.log" "$DEV_ROOT/Backoffice" \
    "${backoffice_env[@]}" \
    node "$DEV_ROOT/Backoffice/node_modules/next/dist/bin/next" dev --hostname 0.0.0.0 --port 3002
fi

health_args=()
(( codex_cloud )) && health_args+=(--codex-cloud)
(( saas_only )) && health_args+=(--saas-only)
(( backoffice_only )) && health_args+=(--backoffice-only)
(( codex_cloud )) && health_args+=(--postgres-ready)
health_started_at=$SECONDS
"$SCRIPT_DIR/health.sh" "${health_args[@]}"
dev_log_duration "health checks DEV" "$health_started_at"
if (( saas_only )); then
  dev_log "DEV SaaS disponível: Angular :4200 e API :8080."
elif (( backoffice_only )); then
  dev_log "DEV Backoffice disponível: Backoffice :3002 e API :8080."
else
  dev_log "DEV disponível: Angular :4200, Landing :3000, Portal :3001, Backoffice :3002 e API :8080."
fi
dev_log_duration "execução total do start.sh" "$script_started_at"
