#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
setup_script_started_at=$SECONDS
source "$SCRIPT_DIR/common.sh"
dev_init_runtime

ensure_jdk21() {
  local javac_path="" system_home="" runtime="$DEV_RUNTIME_DIR/tools/openjdk21"
  if command -v javac >/dev/null 2>&1 && javac -version 2>&1 | grep -q '21\.'; then
    javac_path="$(readlink -f "$(command -v javac)")"
  elif [[ -n "${JAVA_HOME:-}" && -x "$JAVA_HOME/bin/javac" ]] \
      && "$JAVA_HOME/bin/javac" -version 2>&1 | grep -q '21\.'; then
    javac_path="$JAVA_HOME/bin/javac"
  else
    javac_path="$(find "$runtime/usr/lib/jvm" -path '*/bin/javac' -print -quit 2>/dev/null || true)"
  fi

  if [[ -z "$javac_path" ]]; then
    command -v apt-get >/dev/null 2>&1 || { dev_error "JDK 21 ausente; apt-get é necessário para preparar um JDK privado."; return 1; }
    command -v dpkg-deb >/dev/null 2>&1 || { dev_error "dpkg-deb é necessário para extrair o JDK sem alterar pacotes do sistema."; return 1; }
    local apt_root="$DEV_RUNTIME_DIR/tools/apt-jdk21"
    local -a apt_options
    mkdir -p "$apt_root/etc.d" "$apt_root/lists/partial" "$apt_root/archives/partial"
    cat > "$apt_root/sources.list" <<'EOF'
deb https://deb.debian.org/debian trixie main
deb https://deb.debian.org/debian trixie-updates main
deb https://security.debian.org/debian-security trixie-security main
EOF
    apt_options=(
      -o Debug::NoLocking=1
      -o "Dir::Etc::sourcelist=$apt_root/sources.list"
      -o Dir::Etc::sourceparts=-
      -o "Dir::Etc::parts=$apt_root/etc.d"
      -o "Dir::State::lists=$apt_root/lists"
      -o "Dir::Cache=$apt_root"
      -o "Dir::Cache::archives=$apt_root/archives"
      -o Dir::State::status=/var/lib/dpkg/status
      -o 'DPkg::Post-Invoke::='
    )
    dev_log "Baixando pacotes Debian assinados para preparar JDK 21 privado."
    apt-get update "${apt_options[@]}"
    apt-get install --download-only --reinstall --no-install-recommends -y \
      openjdk-21-jre-headless openjdk-21-jdk-headless "${apt_options[@]}"
    mkdir -p "$runtime"
    shopt -s nullglob
    local archives=("$apt_root"/archives/*.deb)
    shopt -u nullglob
    ((${#archives[@]} > 0)) || { dev_error "Pacotes Debian JDK/JRE não foram obtidos."; return 1; }
    local archive
    for archive in "${archives[@]}"; do dpkg-deb -x "$archive" "$runtime"; done
    javac_path="$(find "$runtime/usr/lib/jvm" -path '*/bin/javac' -print -quit 2>/dev/null || true)"
  fi

  [[ -x "$javac_path" ]] || { dev_error "JDK 21 não contém javac executável."; return 1; }
  system_home="${javac_path%/bin/javac}"
  export JAVA_HOME="$system_home"
  export PATH="$JAVA_HOME/bin:$PATH"
  java -version 2>&1 | head -1 | grep -q '21\.' || { dev_error "O backend exige JDK 21."; return 1; }
  javac -version 2>&1 | grep -q '21\.' || { dev_error "javac precisa ser JDK 21."; return 1; }
}

ensure_jdk21

ensure_postgres_client_tools() {
  local pg_root="$DEV_RUNTIME_DIR/tools/postgresql-client17"
  local pg_bin="$pg_root/usr/lib/postgresql/17/bin"
  if command -v psql >/dev/null 2>&1 && command -v pg_dump >/dev/null 2>&1 \
      && command -v pg_restore >/dev/null 2>&1; then
    return 0
  fi
  if [[ ! -x "$pg_bin/psql" || ! -x "$pg_bin/pg_dump" || ! -x "$pg_bin/pg_restore" ]]; then
    command -v apt-get >/dev/null 2>&1 || { dev_error "apt-get é necessário para instalar PostgreSQL client tools sem alterar pacotes do sistema."; return 1; }
    command -v dpkg-deb >/dev/null 2>&1 || { dev_error "dpkg-deb é necessário para extrair PostgreSQL client tools sem alterar pacotes do sistema."; return 1; }
    local apt_root="$DEV_RUNTIME_DIR/tools/apt-postgresql17"
    local -a apt_options
    mkdir -p "$apt_root/etc.d" "$apt_root/lists/partial" "$apt_root/archives/partial"
    cat > "$apt_root/sources.list" <<'EOF'
deb https://deb.debian.org/debian trixie main
deb https://deb.debian.org/debian trixie-updates main
deb https://security.debian.org/debian-security trixie-security main
EOF
    apt_options=(
      -o Debug::NoLocking=1
      -o "Dir::Etc::sourcelist=$apt_root/sources.list"
      -o Dir::Etc::sourceparts=-
      -o "Dir::Etc::parts=$apt_root/etc.d"
      -o "Dir::State::lists=$apt_root/lists"
      -o "Dir::Cache=$apt_root"
      -o "Dir::Cache::archives=$apt_root/archives"
      -o Dir::State::status=/var/lib/dpkg/status
      -o 'DPkg::Post-Invoke::='
    )
    dev_log "Baixando PostgreSQL client tools assinados para uso privado do DEV."
    apt-get update "${apt_options[@]}"
    apt-get install --download-only --reinstall --no-install-recommends -y \
      postgresql-client-17 "${apt_options[@]}"
    mkdir -p "$pg_root"
    shopt -s nullglob
    local archives=("$apt_root"/archives/*.deb)
    shopt -u nullglob
    ((${#archives[@]} > 0)) || { dev_error "Pacotes PostgreSQL client tools não foram obtidos."; return 1; }
    local archive
    for archive in "${archives[@]}"; do dpkg-deb -x "$archive" "$pg_root"; done
  fi
  for tool in psql pg_dump pg_restore; do
    [[ -x "$pg_bin/$tool" ]] || { dev_error "Ferramenta PostgreSQL ausente após extração: $tool."; return 1; }
  done
  export PATH="$pg_bin:$PATH"
}

ensure_postgres_client_tools

if command -v mvn >/dev/null && dev_maven_is_supported "$(command -v mvn)"; then
  maven_bin="$(command -v mvn)"
elif dev_maven_is_supported /workspace/.tools/maven/bin/mvn; then
  maven_bin=/workspace/.tools/maven/bin/mvn
elif dev_maven_is_supported "$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"; then
  maven_bin="$DEV_RUNTIME_DIR/tools/apache-maven-3.9.11/bin/mvn"
else
  MAVEN_VERSION=3.9.11
  MAVEN_SHA512=bcfe4fe305c962ace56ac7b5fc7a08b87d5abd8b7e89027ab251069faebee516b0ded8961445d6d91ec1985dfe30f8153268843c89aa392733d1a3ec956c9978
  maven_archive="$DEV_RUNTIME_DIR/tools/apache-maven-$MAVEN_VERSION-bin.tar.gz"
  maven_home="$DEV_RUNTIME_DIR/tools/apache-maven-$MAVEN_VERSION"
  command -v curl >/dev/null || { dev_error "curl é necessário para instalar Maven 3.9.11."; exit 1; }
  command -v sha512sum >/dev/null || { dev_error "sha512sum é necessário para validar Maven 3.9.11."; exit 1; }
  mkdir -p "$DEV_RUNTIME_DIR/tools"
  if [[ ! -x "$maven_home/bin/mvn" ]]; then
    curl -fsSL --retry 3 "https://archive.apache.org/dist/maven/maven-$MAVEN_VERSION/binaries/apache-maven-$MAVEN_VERSION-bin.tar.gz" -o "$maven_archive"
    printf '%s  %s\n' "$MAVEN_SHA512" "$maven_archive" | sha512sum --check --status || {
      rm -f "$maven_archive"
      dev_error "O checksum do arquivo Maven 3.9.11 não corresponde ao valor Apache fixado."; exit 1;
    }
    tar -xzf "$maven_archive" -C "$DEV_RUNTIME_DIR/tools"
    rm -f "$maven_archive"
  fi
  maven_bin="$maven_home/bin/mvn"
fi

NODE_VERSION=v22.23.5
case "$(uname -m)" in
  x86_64|amd64) node_arch=x64 ;;
  aarch64|arm64) node_arch=arm64 ;;
  *) dev_error "Arquitetura sem binário Node.js 22 compatível: $(uname -m)."; exit 1 ;;
esac
node_home="$DEV_RUNTIME_DIR/tools/node-$NODE_VERSION-$node_arch"
if [[ ! -x "$node_home/bin/node" ]]; then
  command -v curl >/dev/null || { dev_error "curl é necessário para instalar Node.js 22."; exit 1; }
  command -v sha256sum >/dev/null || { dev_error "sha256sum é necessário para validar Node.js 22."; exit 1; }
  mkdir -p "$DEV_RUNTIME_DIR/tools"
  archive_name="node-$NODE_VERSION-linux-$node_arch.tar.xz"
  archive_file="$DEV_RUNTIME_DIR/tools/$archive_name"
  checksum="$(curl -fsSL "https://nodejs.org/dist/$NODE_VERSION/SHASUMS256.txt" \
    | awk -v artifact="$archive_name" '$2 == artifact {print $1}')"
  [[ "$checksum" =~ ^[a-f0-9]{64}$ ]] || { dev_error "Checksum oficial do Node.js 22 não encontrado."; exit 1; }
  curl -fsSL --retry 3 "https://nodejs.org/dist/$NODE_VERSION/$archive_name" -o "$archive_file"
  printf '%s  %s\n' "$checksum" "$archive_file" | sha256sum --check --status || {
    rm -f "$archive_file"
    dev_error "O checksum do arquivo Node.js 22 não corresponde ao manifesto oficial."; exit 1;
  }
  mkdir -p "$node_home"
  tar -xJf "$archive_file" --strip-components=1 -C "$node_home"
  rm -f "$archive_file"
fi
export PATH="$node_home/bin:$PATH"
[[ "$(node --version)" == "$NODE_VERSION" ]] || { dev_error "Node.js precisa ser exatamente $NODE_VERSION."; exit 1; }
YARN_VERSION=1.22.22
yarn_home="$DEV_RUNTIME_DIR/tools/yarn-$YARN_VERSION"
yarn_cli="$yarn_home/node_modules/yarn/bin/yarn.js"
export YARN_CACHE_FOLDER="$DEV_RUNTIME_DIR/tools/yarn-cache"
if [[ ! -f "$yarn_cli" ]]; then
  mkdir -p "$DEV_RUNTIME_DIR/tools/npm-cache"
  NPM_CONFIG_CACHE="$DEV_RUNTIME_DIR/tools/npm-cache" "$node_home/bin/npm" \
    install --prefix "$yarn_home" --ignore-scripts --no-audit --no-fund "yarn@$YARN_VERSION"
fi
[[ -f "$yarn_cli" ]] || { dev_error "Yarn $YARN_VERSION não foi instalado."; exit 1; }
yarn_command=("$node_home/bin/node" "$yarn_cli")

dependency_fingerprint() { sha256sum "$@" | sha256sum | awk '{print $1}'; }
frontend_dependency_hash="$(dependency_fingerprint "$DEV_ROOT/FrontEnd/package.json" "$DEV_ROOT/FrontEnd/yarn.lock")"
frontend_dependency_marker="$DEV_RUNTIME_DIR/dependencies-frontend.sha256"
if [[ -f "$DEV_ROOT/FrontEnd/node_modules/@angular/cli/bin/ng.js" \
    && -f "$DEV_ROOT/FrontEnd/node_modules/playwright-core/package.json" \
    && -s "$frontend_dependency_marker" \
    && "$(<"$frontend_dependency_marker")" == "$frontend_dependency_hash" ]]; then
  dev_log "Dependências Angular/Playwright inalteradas pelo yarn.lock; instalação reutilizada."
else
  dependency_install_started_at=$SECONDS
  dev_log "Instalando dependências Angular e Playwright pelo yarn.lock."
  (cd "$DEV_ROOT/FrontEnd" && "${yarn_command[@]}" install --frozen-lockfile --non-interactive)
  printf '%s\n' "$frontend_dependency_hash" > "$frontend_dependency_marker"
  dev_log_duration "instalação de dependências Angular/Playwright" "$dependency_install_started_at"
fi
dev_log "Verificando dependências das três aplicações React pelo package-lock."
for app in landpage PortalCliente Backoffice; do
  app_dependency_hash="$(dependency_fingerprint "$DEV_ROOT/$app/package.json" "$DEV_ROOT/$app/package-lock.json")"
  app_dependency_marker="$DEV_RUNTIME_DIR/dependencies-$app.sha256"
  if [[ -f "$DEV_ROOT/$app/node_modules/next/dist/bin/next" \
      && -s "$app_dependency_marker" \
      && "$(<"$app_dependency_marker")" == "$app_dependency_hash" ]]; then
    dev_log "Dependências de $app inalteradas pelo package-lock; instalação reutilizada."
  else
    dependency_install_started_at=$SECONDS
    (cd "$DEV_ROOT/$app" && NPM_CONFIG_CACHE="$DEV_RUNTIME_DIR/tools/npm-cache" npm ci --no-audit --no-fund)
    printf '%s\n' "$app_dependency_hash" > "$app_dependency_marker"
    dev_log_duration "instalação de dependências $app" "$dependency_install_started_at"
  fi
done

dev_log "Instalando Chromium e preparando FFmpeg para os testes Playwright."
if [[ -z "${PLAYWRIGHT_CHROMIUM_EXECUTABLE:-}" ]]; then
  if command -v chromium >/dev/null 2>&1; then
    export PLAYWRIGHT_CHROMIUM_EXECUTABLE="$(command -v chromium)"
  else
    (cd "$DEV_ROOT/FrontEnd" && "${yarn_command[@]}" playwright install chromium)
  fi
fi
if command -v ffmpeg >/dev/null 2>&1; then
  ffmpeg_revision="$(python3 - "$DEV_ROOT/FrontEnd/node_modules/playwright-core/browsers.json" <<'PY'
import json
import sys
from pathlib import Path
browser_data = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
print(next(item["revision"] for item in browser_data["browsers"] if item["name"] == "ffmpeg"))
PY
  )"
  ffmpeg_directory="$PLAYWRIGHT_BROWSERS_PATH/ffmpeg-$ffmpeg_revision"
  mkdir -p "$ffmpeg_directory"
  ln -sf "$(command -v ffmpeg)" "$ffmpeg_directory/ffmpeg-linux"
  chmod 700 "$ffmpeg_directory"
else
  (cd "$DEV_ROOT/FrontEnd" && "${yarn_command[@]}" playwright install ffmpeg)
fi
dev_log "Validando que Chromium pode iniciar sem interface gráfica."
(cd "$DEV_ROOT/FrontEnd" && node - <<'JS'
const { chromium } = require('@playwright/test');
(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
    args: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? ['--no-sandbox'] : [],
  });
  await browser.close();
})().catch(error => { console.error(error.message); process.exit(1); });
JS
)

dev_log "Compilando o backend e as quatro aplicações sem acessar o banco."
maven_settings_args=()
proxy_url="${HTTPS_PROXY:-${https_proxy:-${HTTP_PROXY:-${http_proxy:-}}}}"
if [[ -n "$proxy_url" ]]; then
  maven_settings_file="$DEV_RUNTIME_DIR/tools/maven-settings.xml"
  mkdir -p "$(dirname "$maven_settings_file")"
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
xml = ("<settings><proxies><proxy><id>dev-runtime-proxy</id><active>true</active>"
       f"<protocol>{escape(proxy.scheme)}</protocol><host>{escape(proxy.hostname)}</host>"
       f"<port>{port}</port>{auth}</proxy></proxies></settings>")
with open(sys.argv[2], "w", encoding="utf-8") as output:
    output.write(xml)
PY
  chmod 600 "$maven_settings_file"
  maven_settings_args=(-s "$maven_settings_file")
  trap 'rm -f "$maven_settings_file"' EXIT
fi
build_started_at=$SECONDS
"$maven_bin" -B -Dmaven.repo.local="$DEV_RUNTIME_DIR/tools/maven-repository" \
  "${maven_settings_args[@]}" -f "$DEV_ROOT/backend/pom.xml" -DskipTests package
dev_log_duration "compilação do backend" "$build_started_at"
build_started_at=$SECONDS
(cd "$DEV_ROOT/FrontEnd" && "${yarn_command[@]}" ng build --configuration=development)
dev_log_duration "build Angular DEV" "$build_started_at"
build_started_at=$SECONDS
(cd "$DEV_ROOT/landpage" && npm run build)
dev_log_duration "build Landing Page" "$build_started_at"
build_started_at=$SECONDS
(cd "$DEV_ROOT/PortalCliente" && npm run typecheck && npm run build)
dev_log_duration "typecheck/build Portal do Cliente" "$build_started_at"
build_started_at=$SECONDS
(cd "$DEV_ROOT/Backoffice" && npm run typecheck && npm run build)
dev_log_duration "typecheck/build Backoffice" "$build_started_at"

dev_log "Setup concluído. Configure .env local antes de iniciar serviços ou acessar o DEV compartilhado."
dev_log_duration "execução total do setup.sh" "$setup_script_started_at"
