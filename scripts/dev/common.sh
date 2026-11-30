#!/usr/bin/env bash
set -Eeuo pipefail

DEV_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DEV_RUNTIME_DIR="$DEV_ROOT/.dev"
DEV_ENV_FILE="${DEV_ENV_FILE:-$DEV_ROOT/.env.dev}"
export PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-$DEV_RUNTIME_DIR/ms-playwright}"
export YARN_CACHE_FOLDER="${YARN_CACHE_FOLDER:-$DEV_RUNTIME_DIR/tools/yarn-cache}"
postgres_client_bin="$DEV_RUNTIME_DIR/tools/postgresql-client17/usr/lib/postgresql/17/bin"
if [[ -d "$postgres_client_bin" ]]; then export PATH="$postgres_client_bin:$PATH"; fi
if [[ -z "${PLAYWRIGHT_CHROMIUM_EXECUTABLE:-}" ]] && command -v chromium >/dev/null 2>&1; then
  export PLAYWRIGHT_CHROMIUM_EXECUTABLE="$(command -v chromium)"
fi

dev_error() { printf '[dev] ERRO: %s\n' "$*" >&2; }
dev_log() { printf '[dev] %s\n' "$*" >&2; }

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
  if [[ ! -f "$DEV_ENV_FILE" ]]; then
    [[ -n "${SPRING_DATASOURCE_URL:-}" && -n "${SPRING_DATASOURCE_PASSWORD:-}" ]] || {
      dev_error "Configure .env.dev local ou injete as variáveis DEV pelo ambiente seguro."; return 1;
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
      dev_error "Linha inválida no arquivo .env.dev; use somente NOME=valor sem comandos shell."
      return 1
    fi
  done < "$DEV_ENV_FILE"
}

dev_require_values() {
  local missing=() name
  for name in \
    SPRING_PROFILES_ACTIVE SPRING_DATASOURCE_URL SPRING_DATASOURCE_USERNAME \
    SPRING_DATASOURCE_PASSWORD SUPABASE_DB_HOST SUPABASE_DB_NAME JWT_SECRET \
    BACKOFFICE_JWT_SECRET BACKOFFICE_MFA_AES_KEY BACKOFFICE_AUDIT_HMAC_KEY NERITECH_IDENTITY_HMAC_KEY \
    NERITECH_IDENTITY_AES_KEY STRIPE_SECRET_KEY; do
    [[ -n "${!name:-}" ]] || missing+=("$name")
  done
  if ((${#missing[@]})); then
    dev_error "Preencha as variáveis DEV obrigatórias no .env.dev: ${missing[*]}"
    return 1
  fi
}

dev_validate_database_target() {
  dev_require_values
  [[ "$SPRING_PROFILES_ACTIVE" == "dev" ]] || { dev_error "A execução compartilhada aceita apenas SPRING_PROFILES_ACTIVE=dev."; return 1; }
  [[ "$STRIPE_SECRET_KEY" == sk_test_* && "$STRIPE_SECRET_KEY" != sk_live_* ]] || {
    dev_error "DEV exige uma chave Stripe de teste (sk_test_); nenhum segredo foi exibido."; return 1;
  }
  python3 - "$SPRING_DATASOURCE_URL" "$SUPABASE_DB_HOST" "$SUPABASE_DB_NAME" <<'PY'
import re
import sys
from urllib.parse import urlsplit, parse_qs

url, expected_host, expected_db = sys.argv[1:]
if not url.startswith("jdbc:postgresql://"):
    raise SystemExit("[dev] ERRO: SPRING_DATASOURCE_URL precisa apontar para PostgreSQL JDBC.")
parts = urlsplit(url.removeprefix("jdbc:"))
host = (parts.hostname or "").lower()
database = parts.path.removeprefix("/")
host_pattern = re.fullmatch(r"db\.[a-z0-9]+\.supabase\.co|[a-z0-9.-]+\.pooler\.supabase\.com", host)
if parts.username or parts.password or not host_pattern or host != expected_host.lower():
    raise SystemExit("[dev] ERRO: host DEV não corresponde ao host Supabase informado.")
if parts.port != 5432 or database != expected_db:
    raise SystemExit("[dev] ERRO: porta ou banco JDBC não corresponde à identidade DEV informada.")
if parse_qs(parts.query).get("sslmode", [""])[0] != "verify-full":
    raise SystemExit("[dev] ERRO: conexão DEV exige sslmode=verify-full.")
print(f"[dev] Destino validado: Supabase DEV {host}/{database} (TLS verify-full).")
PY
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
