#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/common.sh"
dev_load_env
dev_validate_database_target

command -v pg_dump >/dev/null || { dev_error "pg_dump não encontrado; instale PostgreSQL client tools."; exit 1; }
command -v pg_restore >/dev/null || { dev_error "pg_restore não encontrado; instale PostgreSQL client tools."; exit 1; }
backup_dir_setting="${DEV_BACKUP_DIR:-}"
if [[ -z "$backup_dir_setting" && "$DEV_DATABASE_MODE" == codex-local ]]; then
  backup_dir_setting=/tmp/neritech-dev-backups
fi
backup_root="$(dev_ensure_external_directory "$backup_dir_setting")"
backup_dir="$(mktemp -d "$backup_root/neritech-dev-backup-XXXXXX")"
chmod 700 "$backup_dir"
backup_file="$backup_dir/neritech-dev.dump"
database_user="${DEV_BACKUP_USERNAME:-$DATABASE_USERNAME_DEV}"
database_password="${DEV_BACKUP_PASSWORD:-$DATABASE_PASSWORD_DEV}"

dev_log "Criando backup custom format do PostgreSQL DEV antes de qualquer migration."
PGPASSWORD="$database_password" PGSSLMODE="$(dev_pg_sslmode)" pg_dump \
  --host="$DEV_DATABASE_HOST" --port="$DEV_DATABASE_PORT" --username="$database_user" \
  --dbname="$DEV_DATABASE_NAME" --format=custom --no-owner --no-acl \
  --file="$backup_file" --no-password
chmod 600 "$backup_file"
pg_restore --list "$backup_file" >/dev/null
dev_log "Backup validado e fora do repositório: $backup_file"
printf '%s\n' "$backup_file"
