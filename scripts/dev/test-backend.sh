#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/common.sh"
dev_init_runtime

command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1 || {
  dev_error "Docker ativo é necessário para os testes Testcontainers isolados."; exit 1;
}

if command -v javac >/dev/null 2>&1 && javac -version 2>&1 | grep -q '21\.'; then
  :
elif [[ -n "${JAVA_HOME:-}" && -x "$JAVA_HOME/bin/javac" ]] \
    && "$JAVA_HOME/bin/javac" -version 2>&1 | grep -q '21\.'; then
  export PATH="$JAVA_HOME/bin:$PATH"
else
  jdk_compiler="$(find "$DEV_RUNTIME_DIR/tools/openjdk21/usr/lib/jvm" -path '*/bin/javac' -print -quit 2>/dev/null || true)"
  [[ -n "$jdk_compiler" ]] || { dev_error "JDK 21 ausente; execute bash scripts/dev/setup.sh."; exit 1; }
  export JAVA_HOME="${jdk_compiler%/bin/javac}"
  export PATH="$JAVA_HOME/bin:$PATH"
fi

if command -v mvn >/dev/null 2>&1 && dev_maven_is_supported "$(command -v mvn)"; then
  maven_bin="$(command -v mvn)"
elif dev_maven_is_supported /workspace/.tools/maven/bin/mvn; then
  maven_bin=/workspace/.tools/maven/bin/mvn
elif dev_maven_is_supported "$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"; then
  maven_bin="$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"
else
  dev_error "Maven 3.9+ ausente; execute bash scripts/dev/setup.sh."; exit 1
fi

maven_settings_args=()
proxy_url="${HTTPS_PROXY:-${https_proxy:-${HTTP_PROXY:-${http_proxy:-}}}}"
if [[ -n "$proxy_url" ]]; then
  mkdir -p "$DEV_RUNTIME_DIR/tools"
  maven_settings_file="$DEV_RUNTIME_DIR/tools/maven-test-settings.xml"
  python3 - "$proxy_url" "$maven_settings_file" <<'PY'
import sys
from urllib.parse import urlsplit
from xml.sax.saxutils import escape

proxy = urlsplit(sys.argv[1])
if proxy.scheme not in ("http", "https") or not proxy.hostname:
    raise SystemExit("[dev] ERRO: URL do proxy HTTPS incompatível com Maven.")
port = proxy.port or (443 if proxy.scheme == "https" else 80)
auth = ""
if proxy.username is not None:
    auth += f"<username>{escape(proxy.username)}</username>"
if proxy.password is not None:
    auth += f"<password>{escape(proxy.password)}</password>"
xml = ("<settings><proxies><proxy><id>isolated-test-proxy</id><active>true</active>"
       f"<protocol>{escape(proxy.scheme)}</protocol><host>{escape(proxy.hostname)}</host>"
       f"<port>{port}</port>{auth}</proxy></proxies></settings>")
with open(sys.argv[2], "w", encoding="utf-8") as output:
    output.write(xml)
PY
  chmod 600 "$maven_settings_file"
  maven_settings_args=(-s "$maven_settings_file")
  trap 'rm -f "$maven_settings_file"' EXIT
fi

dev_log "Executando Maven com profile test e PostgreSQL efêmero Testcontainers."
env -u NERITECH_TEST_DATABASE_URL -u NERITECH_TEST_DATABASE_USERNAME \
  -u NERITECH_TEST_DATABASE_PASSWORD -u APP_ENV -u DATABASE_URL_DEV \
  -u DATABASE_URL -u DATABASE_USERNAME -u DATABASE_PASSWORD \
  -u DATABASE_USERNAME_DEV -u DATABASE_PASSWORD_DEV \
  -u DATABASE_ALLOWED_HOSTS_DEV -u DB_NAME_DEV -u JWT_SECRET_DEV \
  -u BACKOFFICE_JWT_SECRET_DEV -u BACKOFFICE_MFA_AES_KEY_DEV \
  -u BACKOFFICE_AUDIT_HMAC_KEY_DEV -u NERITECH_IDENTITY_HMAC_KEY_DEV \
  -u NERITECH_IDENTITY_AES_KEY_DEV -u STRIPE_SECRET_KEY_DEV \
  -u SPRING_DATASOURCE_URL \
  -u SPRING_DATASOURCE_USERNAME -u SPRING_DATASOURCE_PASSWORD \
  -u SPRING_FLYWAY_URL -u SPRING_FLYWAY_USER -u SPRING_FLYWAY_PASSWORD \
  -u SUPABASE_DB_HOST -u SUPABASE_DB_NAME -u STRIPE_SECRET_KEY \
  -u STRIPE_WEBHOOK_SECRET -u STRIPE_PUBLISHABLE_KEY \
  -u STRIPE_HOMOLOGACAO_REAL -u STRIPE_HOMOLOGACAO_CLI \
  -u NERITECH_QA_ADMIN_EMAIL -u NERITECH_QA_ADMIN_PASSWORD \
  -u PLAYWRIGHT_DEV_ADMIN_USER -u PLAYWRIGHT_DEV_ADMIN_PASSWORD \
  NERITECH_BOOTSTRAP_ENABLED=false NERITECH_SEED_ENABLED=false \
  ASSINATURA_RECONCILIACAO_ENABLED=false \
  SPRING_PROFILES_ACTIVE=test \
  "$maven_bin" "${maven_settings_args[@]}" -B \
  -Dmaven.repo.local="$DEV_RUNTIME_DIR/tools/maven-repository" \
  -f "$DEV_ROOT/backend/pom.xml" test "$@"
