#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
codex_cloud=0
confirmed=0
for argument in "$@"; do
  case "$argument" in
    --codex-cloud) codex_cloud=1 ;;
    --confirm-dev-qa) confirmed=1 ;;
    *) printf '[dev] ERRO: opção desconhecida: %s.\n' "$argument" >&2; exit 2 ;;
  esac
done
if (( codex_cloud )); then export DEV_ENV_FILE="$SCRIPT_DIR/../../.dev/codex-cloud-runtime.env"; fi
source "$SCRIPT_DIR/common.sh"
dev_use_java21
if (( ! confirmed )); then
  dev_error "Uso: bash scripts/dev/seed.sh --confirm-dev-qa [--codex-cloud] (cria dados QA fictícios sem apagar dados)."
  exit 2
fi
dev_load_env
if (( codex_cloud )); then
  dev_ensure_codex_postgres
  dev_ensure_qa_credentials
fi
dev_validate_database_target
[[ -n "${NERITECH_QA_ADMIN_EMAIL:-}" && -n "${NERITECH_QA_ADMIN_PASSWORD:-}" ]] || {
  dev_error "Configure NERITECH_QA_ADMIN_EMAIL e NERITECH_QA_ADMIN_PASSWORD antes do seed."; exit 1;
}
[[ -s "$DEV_ROOT/backend/target/saas-0.0.1-SNAPSHOT.jar" ]] || {
  dev_error "Backend compilado ausente; execute bash scripts/dev/setup.sh."; exit 1;
}

seed_jar="$DEV_ROOT/backend/target/saas-0.0.1-SNAPSHOT.jar"
seed_pid_file="$DEV_RUNTIME_DIR/seed.pid"
seed_log="$DEV_RUNTIME_DIR/seed.log"
seed_process_matches() {
  local pid="$1"
  [[ "$pid" =~ ^[0-9]+$ && -r "/proc/$pid/cmdline" ]] \
    && tr '\0' ' ' < "/proc/$pid/cmdline" | grep -Fq -- "$seed_jar" \
    && tr '\0' ' ' < "/proc/$pid/cmdline" | grep -Fq -- '--neritech.seed.enabled=true'
}
seed_stop_process() {
  local pid="$1" attempt
  if seed_process_matches "$pid"; then
    kill -TERM "$pid" 2>/dev/null || true
    for attempt in $(seq 1 20); do
      seed_process_matches "$pid" || break
      sleep 1
    done
    if seed_process_matches "$pid"; then kill -KILL "$pid" 2>/dev/null || true; fi
  fi
  rm -f "$seed_pid_file"
}

if [[ -s "$seed_pid_file" ]] && seed_process_matches "$(<"$seed_pid_file")"; then
  dev_error "Já existe um processo de seed QA deste checkout; nenhum processo foi interrompido."; exit 1
fi
rm -f "$seed_pid_file"
chmod 700 "$DEV_RUNTIME_DIR"
: > "$seed_log"
chmod 600 "$seed_log"
trap 'seed_stop_process "${seed_pid:-}"' EXIT
trap 'seed_stop_process "${seed_pid:-}"; exit 130' INT
trap 'seed_stop_process "${seed_pid:-}"; exit 143' TERM

cd "$DEV_ROOT/backend"
(
  nohup java -jar "$seed_jar" \
    --spring.profiles.active=dev \
    --spring.main.web-application-type=servlet \
    --server.address=127.0.0.1 \
    --server.port=0 \
    --spring.task.scheduling.enabled=false \
    --neritech.seed.enabled=true \
    --neritech.flyway.migrate-enabled=false \
    --assinatura.reconciliacao.enabled=false \
    --neritech.backoffice.catalogo.importacoes.enabled=false \
    > "$seed_log" 2>&1 < /dev/null &
  echo $! > "$seed_pid_file"
)
chmod 600 "$seed_pid_file"
seed_pid="$(<"$seed_pid_file")"
seed_started=$SECONDS
while ! grep -Fq 'DEV QA seed ready: two isolated synthetic companies and administrators are available.' "$seed_log"; do
  if ! seed_process_matches "$seed_pid"; then
    dev_error "O processo de seed terminou antes da confirmação; consulte o log privado em $seed_log."; exit 1
  fi
  if (( SECONDS - seed_started >= 180 )); then
    dev_error "O seed QA excedeu 180 segundos; o processo será encerrado com segurança."; exit 1
  fi
  sleep 2
done

sslmode="$(dev_pg_sslmode)"
while :; do
  admin_count="$(PGPASSWORD="$DATABASE_PASSWORD_DEV" PGSSLMODE="$sslmode" psql --no-password \
    --host="$DEV_DATABASE_HOST" --port="$DEV_DATABASE_PORT" --dbname="$DEV_DATABASE_NAME" \
    --username="$DATABASE_USERNAME_DEV" --set=ON_ERROR_STOP=1 --tuples-only --no-align \
    --command="select count(*)::text from public.usuarios where login in ('qa.admin', 'qa.admin02')")"
  if [[ "$admin_count" == 2 ]]; then break; fi
  if ! seed_process_matches "$seed_pid" || (( SECONDS - seed_started >= 30 )); then
    dev_error "O seed não confirmou os dois administradores no PostgreSQL; consulte o log privado em $seed_log."; exit 1
  fi
  sleep 1
done
seed_stop_process "$seed_pid"
seed_pid=''
trap - EXIT INT TERM
dev_log "Seed QA idempotente finalizado; contas e dados preexistentes foram preservados."
