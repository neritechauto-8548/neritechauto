#!/usr/bin/env bash
set -Eeuo pipefail

DEV_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DEV_RUNTIME_DIR="$DEV_ROOT/.dev"
DEV_ENV_FILE="${DEV_ENV_FILE:-$DEV_ROOT/.env}"
export PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-$DEV_RUNTIME_DIR/ms-playwright}"
export YARN_CACHE_FOLDER="${YARN_CACHE_FOLDER:-$DEV_RUNTIME_DIR/tools/yarn-cache}"
postgres_client_bin="$DEV_RUNTIME_DIR/tools/postgresql-client17/usr/lib/postgresql/17/bin"
if [[ -d "$postgres_client_bin" ]]; then export PATH="$postgres_client_bin:$PATH"; fi
if [[ -z "${PLAYWRIGHT_CHROMIUM_EXECUTABLE:-}" ]] && command -v chromium >/dev/null 2>&1; then
  export PLAYWRIGHT_CHROMIUM_EXECUTABLE="$(command -v chromium)"
fi

dev_error() { printf '[dev] ERRO: %s\n' "$*" >&2; }
dev_log() { printf '[dev] %s\n' "$*" >&2; }
dev_log_duration() { dev_log "Tempo — $1: $((SECONDS - $2)) s."; }

dev_use_node22() {
  local node_arch
  case "$(uname -m)" in x86_64|amd64) node_arch=x64 ;; aarch64|arm64) node_arch=arm64 ;; *) return 0 ;; esac
  local node_home="$DEV_RUNTIME_DIR/tools/node-v22.23.5-$node_arch"
  if [[ -x "$node_home/bin/node" ]]; then export PATH="$node_home/bin:$PATH"; fi
}

dev_use_java21() {
  local java_home=""
  local private_java="$(find "$DEV_RUNTIME_DIR/tools/openjdk21/usr/lib/jvm" -path '*/bin/java' -print -quit 2>/dev/null || true)"
  if [[ -n "$private_java" && -x "$private_java" ]]; then
    java_home="${private_java%/bin/java}"
  elif [[ -n "${JAVA_HOME:-}" && -x "$JAVA_HOME/bin/java" ]] \
      && "$JAVA_HOME/bin/java" -version 2>&1 | head -1 | grep -q '21\.'; then
    java_home="$JAVA_HOME"
  elif command -v java >/dev/null 2>&1 \
      && java -version 2>&1 | head -1 | grep -q '21\.'; then
    return 0
  else
    dev_error "JDK 21 ausente; execute bash scripts/dev/setup.sh."; return 1
  fi
  export JAVA_HOME="$java_home"
  export PATH="$JAVA_HOME/bin:$PATH"
}

dev_yarn() {
  local node_arch
  case "$(uname -m)" in x86_64|amd64) node_arch=x64 ;; aarch64|arm64) node_arch=arm64 ;; *) node_arch="" ;; esac
  local node_home="$DEV_RUNTIME_DIR/tools/node-v22.23.5-${node_arch:-x64}"
  local yarn_cli="$DEV_RUNTIME_DIR/tools/yarn-1.22.22/node_modules/yarn/bin/yarn.js"
  if [[ -x "$node_home/bin/node" && -f "$yarn_cli" ]]; then
    "$node_home/bin/node" "$yarn_cli" "$@"
  elif command -v yarn >/dev/null 2>&1; then
    yarn "$@"
  else
    dev_error "Yarn 1.22 ausente; execute bash scripts/dev/setup.sh."; return 1
  fi
}

dev_maven_is_supported() {
  local candidate="$1"
  [[ -x "$candidate" ]] \
    && "$candidate" --version 2>/dev/null | head -1 | grep -Eq '^Apache Maven 3\.(9|[1-9][0-9])(\.|$)'
}

dev_load_env() {
  # Um DATABASE_URL_DEV local injetado pelo Codex Cloud prevalece sobre um .env
  # eventualmente presente no checkout; o .env do computador continua sendo lido.
  if [[ -n "${DATABASE_URL_DEV:-}" ]] && python3 <<'PY'
import os
import sys
from urllib.parse import urlsplit
try:
    parsed = urlsplit(os.environ["DATABASE_URL_DEV"].removeprefix("jdbc:"))
    raise SystemExit(0 if parsed.hostname == "127.0.0.1" and parsed.port == 5434 else 1)
except ValueError:
    raise SystemExit(1)
PY
  then
    dev_log "Usando as variáveis DEV injetadas no processo; .env local preservado."
    return 0
  fi
  if [[ ! -f "$DEV_ENV_FILE" ]]; then
    [[ -n "${DATABASE_URL_DEV:-}" && -n "${DATABASE_PASSWORD_DEV:-}" ]] || {
      dev_error "Configure .env local ou injete as variáveis DEV pelo ambiente seguro."; return 1;
    }
    return 0
  fi
  chmod 600 "$DEV_ENV_FILE"
  while IFS= read -r linha || [[ -n "$linha" ]]; do
    [[ "$linha" =~ ^[[:space:]]*(#|$) ]] && continue
    if [[ "$linha" =~ ^[[:space:]]*([A-Za-z_][A-Za-z0-9_]*)=(.*)$ ]]; then
      local chave="${BASH_REMATCH[1]}" valor="${BASH_REMATCH[2]}"
      if [[ "$valor" =~ ^\"(.*)\"$ || "$valor" =~ ^\'(.*)\'$ ]]; then valor="${BASH_REMATCH[1]}"; fi
      export "$chave=$valor"
    else
      dev_error "Linha inválida no arquivo .env; use somente NOME=valor sem comandos shell."
      return 1
    fi
  done < "$DEV_ENV_FILE"
}

dev_ensure_codex_postgres() {
  local postgres_setup_started=$SECONDS
  local image='postgres@sha256:f2f98726820d0342055351c6e9d36e705f5bfffb3dd53ff556325114b08afb6d'
  local name='neritech-dev-postgres'
  local password_file="$DEV_RUNTIME_DIR/postgres-password"
  local data_dir="$DEV_RUNTIME_DIR/postgres-data"
  local database_url='jdbc:postgresql://127.0.0.1:5434/nerisys?prepareThreshold=0&preparedStatementCacheQueries=0&preparedStatementCacheSizeMiB=0'

  command -v docker >/dev/null 2>&1 || { dev_error "Docker não está disponível para iniciar o PostgreSQL do Codex Cloud."; return 1; }
  docker info >/dev/null 2>&1 || { dev_error "O daemon Docker do Codex Cloud não está disponível."; return 1; }
  dev_init_runtime
  [[ ! -L "$data_dir" && ! -L "$password_file" ]] || {
    dev_error "Os caminhos privados do PostgreSQL não podem ser links simbólicos."; return 1;
  }
  if [[ ! -e "$data_dir" ]]; then
    mkdir -p "$data_dir"
    chmod 700 "$data_dir"
  fi
  [[ -d "$data_dir" ]] || { dev_error "O caminho reservado aos dados PostgreSQL não é um diretório; nenhum dado foi alterado."; return 1; }

  local container_exists=0
  if docker container inspect "$name" >/dev/null 2>&1; then container_exists=1; fi
  if [[ ! -s "$password_file" ]]; then
    if (( container_exists )) || [[ -f "$data_dir/PG_VERSION" ]]; then
      dev_error "O PostgreSQL já possui dados, mas a senha privada não está disponível; dados preservados e inicialização interrompida."; return 1
    fi
    umask 077
    python3 - "$password_file" <<'PY'
import secrets
import sys
from pathlib import Path
path = Path(sys.argv[1])
path.write_text(secrets.token_urlsafe(32) + "\n", encoding="ascii")
path.chmod(0o600)
PY
  fi
  [[ -f "$password_file" ]] || { dev_error "Arquivo privado de senha PostgreSQL inválido."; return 1; }
  chmod 600 "$password_file"
  [[ -s "$password_file" ]] || { dev_error "A senha privada PostgreSQL está vazia."; return 1; }

  if ! docker image inspect "$image" >/dev/null 2>&1; then
    dev_log "Baixando imagem PostgreSQL 16 fixada por digest."
    docker pull "$image" >/dev/null
  fi

  if (( container_exists )); then
    local inspect_ok=0
    if docker container inspect --format '{{json .}}' "$name" | python3 -c '
import json
import sys
from pathlib import Path
try:
    value = json.load(sys.stdin)
    image, data_dir, password_file = sys.argv[1:]
    env = set(value["Config"].get("Env") or [])
    mounts = {(item.get("Source"), item.get("Destination"), item.get("RW"))
              for item in value.get("Mounts", [])}
    bindings = value["HostConfig"]["PortBindings"].get("5432/tcp") or []
    ports_ok = any(item.get("HostIp") == "127.0.0.1" and item.get("HostPort") == "5434"
                   for item in bindings)
    mounts_ok = (str(Path(data_dir).resolve()), "/var/lib/postgresql/data", True) in mounts
    mounts_ok = mounts_ok and (str(Path(password_file).resolve()),
                               "/run/secrets/postgres-password", False) in mounts
    env_ok = {"POSTGRES_DB=nerisys", "POSTGRES_USER=postgres",
              "POSTGRES_PASSWORD_FILE=/run/secrets/postgres-password"}.issubset(env)
    password_not_embedded = not any(item.startswith("POSTGRES_PASSWORD=") for item in env)
    valid = value["Config"].get("Image") == image and ports_ok and mounts_ok and env_ok and password_not_embedded
    raise SystemExit(0 if valid else 1)
except Exception:
    raise SystemExit(1)
' "$image" "$data_dir" "$password_file"
    then inspect_ok=1; fi
    (( inspect_ok )) || { dev_error "Já existe um container com o nome esperado, mas sua configuração não corresponde ao PostgreSQL DEV; container e dados preservados."; return 1; }
  else
    if python3 - <<'PY'
import socket
with socket.socket() as sock:
    sock.settimeout(0.4)
    try:
        sock.connect(("127.0.0.1", 5434))
    except OSError:
        raise SystemExit(1)
PY
    then
      dev_error "A porta local 5434 já está ocupada; nenhum processo será encerrado."; return 1
    fi
    docker run --detach --name "$name" --restart unless-stopped \
      --label neritech.dev=true --label neritech.component=postgresql \
      --publish 127.0.0.1:5434:5432 \
      --env POSTGRES_DB=nerisys --env POSTGRES_USER=postgres \
      --env POSTGRES_PASSWORD_FILE=/run/secrets/postgres-password \
      --volume "$password_file:/run/secrets/postgres-password:ro" \
      --volume "$data_dir:/var/lib/postgresql/data" "$image" >/dev/null
  fi

  if [[ "$(docker container inspect --format '{{.State.Running}}' "$name")" != true ]]; then
    docker start "$name" >/dev/null
  fi
  local started=$SECONDS
  until docker exec "$name" pg_isready -q -U postgres -d postgres >/dev/null 2>&1; do
    if (( SECONDS - started >= 60 )); then dev_error "PostgreSQL não ficou pronto em 60 segundos; container e dados foram preservados."; return 1; fi
    sleep 2
  done
  docker exec "$name" sh -ceu '
    export PGPASSWORD="$(cat /run/secrets/postgres-password)"
    psql --no-password -h 127.0.0.1 -U postgres -d postgres -v ON_ERROR_STOP=1 -Atc "SELECT 1" | grep -qx 1
    if ! psql --no-password -h 127.0.0.1 -U postgres -d postgres -Atc "SELECT 1 FROM pg_database WHERE datname = '\''nerisys'\''" | grep -qx 1; then
      createdb --no-password -h 127.0.0.1 -U postgres --owner=postgres --encoding=UTF8 nerisys
    fi
    result="$(psql --no-password -h 127.0.0.1 -U postgres -d nerisys -v ON_ERROR_STOP=1 -Atc "SELECT current_database() || '\''|'\'' || current_schema() || '\''|'\'' || current_user || '\''|'\'' || current_setting('\''server_encoding'\'')")"
    test "$result" = "nerisys|public|postgres|UTF8"
    psql --no-password -h 127.0.0.1 -U postgres -d nerisys -v ON_ERROR_STOP=1 -Atc "SELECT 1" | grep -qx 1
  '

  export DATABASE_URL="$database_url" DATABASE_URL_DEV="$database_url"
  export DATABASE_USERNAME=postgres DATABASE_USERNAME_DEV=postgres
  export DATABASE_PASSWORD="$(<"$password_file")" DATABASE_PASSWORD_DEV="$(<"$password_file")"
  export SPRING_DATASOURCE_URL="$database_url" SPRING_DATASOURCE_USERNAME=postgres
  export SPRING_DATASOURCE_PASSWORD="$(<"$password_file")"
  export SPRING_FLYWAY_URL="$database_url" SPRING_FLYWAY_USER=postgres
  export SPRING_FLYWAY_PASSWORD="$(<"$password_file")"
  export DATABASE_ALLOWED_HOSTS_DEV='localhost,127.0.0.1,::1' DB_NAME_DEV=nerisys
  dev_log "PostgreSQL 16 DEV disponível em 127.0.0.1:5434; datasource e Flyway do processo apontados ao banco interno e autenticados."
  dev_log_duration "verificação/bootstrap PostgreSQL DEV" "$postgres_setup_started"
}

dev_ensure_qa_credentials() {
  local credentials_file="$DEV_RUNTIME_DIR/qa-credentials"
  local password_file="$DEV_RUNTIME_DIR/qa-admin-password"
  local report_password_file="$DEV_RUNTIME_DIR/qa-report-actor-password"
  local report_credentials_file="$DEV_RUNTIME_DIR/qa-report-actor-credentials"
  [[ ! -L "$credentials_file" && ! -L "$password_file" ]] || {
    dev_error "Os caminhos privados das credenciais QA não podem ser links simbólicos."; return 1;
  }
  [[ ! -L "$report_password_file" && ! -L "$report_credentials_file" ]] || {
    dev_error "Os caminhos privados dos atores QA de relatórios não podem ser links simbólicos."; return 1;
  }
  if [[ ! -s "$password_file" ]]; then
    umask 077
    python3 - "$password_file" <<'PY'
import secrets
import sys
from pathlib import Path
path = Path(sys.argv[1])
path.write_text(secrets.token_urlsafe(24) + "\n", encoding="ascii")
path.chmod(0o600)
PY
  fi
  chmod 600 "$password_file"
  local password
  password="$(<"$password_file")"
  [[ "${#password}" -ge 16 && "${#password}" -le 72 ]] || { dev_error "A senha QA privada tem formato inválido."; return 1; }
  if [[ ! -s "$credentials_file" ]]; then
    umask 077
    {
      printf 'Empresa QA 01\nLogin: qa.admin\nE-mail: qa.admin@neritech.test\nSenha: %s\n\n' "$password"
      printf 'Empresa QA 02\nLogin: qa.admin02\nE-mail: qa.admin02@neritech.test\nSenha: %s\n' "$password"
    } > "$credentials_file"
  fi
  chmod 600 "$credentials_file"
  if [[ ! -s "$report_password_file" ]]; then
    umask 077
    python3 - "$report_password_file" <<'PY'
import secrets
import sys
from pathlib import Path
path = Path(sys.argv[1])
path.write_text(secrets.token_urlsafe(24) + "\n", encoding="ascii")
path.chmod(0o600)
PY
  fi
  chmod 600 "$report_password_file"
  local report_password
  report_password="$(<"$report_password_file")"
  [[ "${#report_password}" -ge 16 && "${#report_password}" -le 72 ]] || {
    dev_error "A senha privada dos atores QA de relatórios tem formato inválido."; return 1;
  }
  if [[ ! -s "$report_credentials_file" ]]; then
    umask 077
    {
      printf 'Usuário QA autorizado para relatórios\nLogin: qa.rel24.viewer\nE-mail: qa.rel24.viewer@neritech.test\nSenha: %s\n\n' "$report_password"
      printf 'Usuário QA sem permissão de relatórios\nLogin: qa.rel24.noaccess\nE-mail: qa.rel24.noaccess@neritech.test\nSenha: %s\n' "$report_password"
    } > "$report_credentials_file"
  fi
  chmod 600 "$report_credentials_file"
  export NERITECH_QA_ADMIN_EMAIL=qa.admin@neritech.test
  export NERITECH_QA_ADMIN_PASSWORD="$password"
  export PLAYWRIGHT_DEV_ADMIN_USER=qa.admin@neritech.test
  export PLAYWRIGHT_DEV_ADMIN_PASSWORD="$password"
  export PLAYWRIGHT_DEV_EMPRESA_A_USER=qa.admin@neritech.test
  export PLAYWRIGHT_DEV_EMPRESA_A_PASSWORD="$password"
  export PLAYWRIGHT_DEV_EMPRESA_B_USER=qa.admin02@neritech.test
  export PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD="$password"
  export PLAYWRIGHT_DEV_REPORT_ACTOR_PASSWORD="$report_password"
  dev_log "Credenciais sintéticas de QA armazenadas com permissão privada em .dev/qa-credentials."
}

dev_require_values() {
  local missing=() name
  for name in \
    APP_ENV SPRING_PROFILES_ACTIVE DATABASE_URL_DEV DATABASE_USERNAME_DEV \
    DATABASE_PASSWORD_DEV DATABASE_ALLOWED_HOSTS_DEV DB_NAME_DEV JWT_SECRET_DEV \
    BACKOFFICE_JWT_SECRET_DEV BACKOFFICE_MFA_AES_KEY_DEV BACKOFFICE_AUDIT_HMAC_KEY_DEV \
    NERITECH_IDENTITY_HMAC_KEY_DEV NERITECH_IDENTITY_AES_KEY_DEV \
    NERITECH_CHAVE_CRIPTOGRAFIA STRIPE_SECRET_KEY_DEV; do
    [[ -n "${!name:-}" ]] || missing+=("$name")
  done
  if ((${#missing[@]})); then
    dev_error "Preencha as variáveis DEV obrigatórias no .env: ${missing[*]}"
    return 1
  fi
}

dev_validate_database_target() {
  dev_require_values
  [[ "$APP_ENV" == "dev" ]] || { dev_error "APP_ENV deve ser exatamente dev."; return 1; }
  [[ "$SPRING_PROFILES_ACTIVE" == "dev" ]] || { dev_error "A execução compartilhada aceita apenas SPRING_PROFILES_ACTIVE=dev."; return 1; }
  [[ "$STRIPE_SECRET_KEY_DEV" == sk_test_* && "$STRIPE_SECRET_KEY_DEV" != sk_live_* ]] || {
    dev_error "DEV exige uma chave Stripe de teste (sk_test_); nenhum segredo foi exibido."; return 1;
  }
  local target
  target="$(python3 <<'PY'
import os
import re
import sys
from urllib.parse import urlsplit, parse_qs

url = os.environ["DATABASE_URL_DEV"]
allowed_hosts_raw = os.environ["DATABASE_ALLOWED_HOSTS_DEV"]
expected_db = os.environ["DB_NAME_DEV"]
username = os.environ["DATABASE_USERNAME_DEV"]
if not url.startswith("jdbc:postgresql://"):
    raise SystemExit("[dev] ERRO: DATABASE_URL_DEV precisa apontar para PostgreSQL JDBC.")
parts = urlsplit(url.removeprefix("jdbc:"))
host = (parts.hostname or "").lower()
database = parts.path.removeprefix("/")
allowed_hosts = {item.strip().lower() for item in allowed_hosts_raw.split(",") if item.strip()}
if parts.username or parts.password or host not in allowed_hosts:
    raise SystemExit("[dev] ERRO: alvo PostgreSQL DEV fora dos hosts autorizados.")
if host == "127.0.0.1":
    if parts.port != 5434 or database != "nerisys" or expected_db != "nerisys" or username != "postgres":
        raise SystemExit("[dev] ERRO: PostgreSQL local DEV exige 127.0.0.1:5434/nerisys e usuário postgres.")
    if not allowed_hosts.issubset({"localhost", "127.0.0.1", "::1"}):
        raise SystemExit("[dev] ERRO: hosts autorizados no PostgreSQL local devem ser loopback.")
    print(f"codex-local|{host}|{parts.port}|{database}")
    raise SystemExit(0)
pooler_pattern = r"[a-z0-9-]+\.pooler\.supabase\.com"
project_hosts = {item for item in allowed_hosts if re.fullmatch(r"db\.[a-z0-9]{20}\.supabase\.co", item)}
if not re.fullmatch(pooler_pattern, host):
    raise SystemExit("[dev] ERRO: DATABASE_URL_DEV não aponta ao Session Pooler DEV autorizado.")
if parts.port != 5432 or database != "postgres" or expected_db != "postgres":
    raise SystemExit("[dev] ERRO: DEV precisa usar o banco postgres na porta 5432.")
if len(project_hosts) != 1 or len(allowed_hosts) != 2 or allowed_hosts != {host, *project_hosts}:
    raise SystemExit("[dev] ERRO: DATABASE_ALLOWED_HOSTS_DEV deve listar somente o pooler e o host do mesmo projeto.")
project_ref = next(iter(project_hosts))[3:-len(".supabase.co")]
if not username.endswith("." + project_ref) or username.count(".") != 1:
    raise SystemExit("[dev] ERRO: DATABASE_USERNAME_DEV precisa ser ROLE.PROJECT_REF do mesmo projeto.")
if parse_qs(parts.query).get("sslmode", [""])[0] != "verify-full":
    raise SystemExit("[dev] ERRO: DATABASE_URL_DEV exige sslmode=verify-full.")
print(f"supabase|{host}|{parts.port}|{database}")
PY
  )"
  IFS='|' read -r DEV_DATABASE_MODE DEV_DATABASE_HOST DEV_DATABASE_PORT DEV_DATABASE_NAME <<< "$target"
  export DEV_DATABASE_MODE DEV_DATABASE_HOST DEV_DATABASE_PORT DEV_DATABASE_NAME
  if [[ "$DEV_DATABASE_MODE" == codex-local ]]; then
    dev_log "Destino validado: PostgreSQL local DEV $DEV_DATABASE_HOST:$DEV_DATABASE_PORT/$DEV_DATABASE_NAME."
  else
    dev_log "Destino validado: Supabase DEV $DEV_DATABASE_HOST/$DEV_DATABASE_NAME (TLS verify-full)."
  fi
}

dev_pg_sslmode() {
  if [[ "${DEV_DATABASE_MODE:-}" == codex-local ]]; then printf 'disable'; else printf 'verify-full'; fi
}

dev_ensure_external_directory() {
  local path="$1"
  [[ -n "$path" ]] || { dev_error "Defina DEV_BACKUP_DIR como diretório privado fora do repositório."; return 1; }
  mkdir -p -- "$path"
  local real_path
  real_path="$(cd "$path" && pwd -P)"
  case "$real_path/" in
    "$DEV_ROOT/"* ) dev_error "Backups DEV precisam ficar fora do repositório."; return 1 ;;
  esac
  printf '%s\n' "$real_path"
}

dev_init_runtime() {
  mkdir -p "$DEV_RUNTIME_DIR"
  chmod 700 "$DEV_RUNTIME_DIR"
}

dev_wait_for_url() {
  local url="$1" timeout_seconds="$2" start="$SECONDS"
  until curl -fsS --max-time 3 "$url" >/dev/null 2>&1; do
    if (( SECONDS - start >= timeout_seconds )); then return 1; fi
    sleep 2
  done
}

dev_wait_angular_sources() {
  local log="$DEV_RUNTIME_DIR/angular.log" newest=0 modified success_line success_time success_epoch failure_line
  local source start="$SECONDS" attempt
  for source in "$@"; do
    [[ -f "$source" ]] || { dev_error "Fonte Angular esperada não existe: $source"; return 1; }
    modified="$(stat -c '%Y' "$source")"
    (( modified > newest )) && newest="$modified"
  done
  [[ -f "$log" ]] || { dev_error "Log do Angular DEV ausente: $log"; return 1; }

  for attempt in $(seq 1 180); do
    success_line="$(grep -n 'Application bundle generation complete\.' "$log" | tail -1 | cut -d: -f1 || true)"
    success_time="$(grep 'Application bundle generation complete\.' "$log" | tail -1 | sed -nE 's/.* - ([0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:.]+Z).*/\1/p')"
    if [[ -n "$success_time" ]]; then
      success_epoch="$(date -d "$success_time" +%s 2>/dev/null || true)"
      if [[ "$success_epoch" =~ ^[0-9]+$ ]] && (( success_epoch >= newest )); then
        dev_log_duration "compilação Angular DEV após alterações" "$start"
        return 0
      fi
    fi
    failure_line="$(grep -n 'Application bundle generation failed\.' "$log" | tail -1 | cut -d: -f1 || true)"
    if [[ -n "$failure_line" && -n "$success_line" ]] && (( failure_line > success_line )); then
      dev_error "Angular DEV reportou falha de compilação após as alterações; consulte o log privado $log."
      return 1
    fi
    sleep 1
  done
  dev_error "Angular DEV não concluiu a compilação das fontes alteradas em 180 segundos; consulte o log privado $log."
  return 1
}
