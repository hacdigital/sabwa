#!/usr/bin/env bash
# Membuat role database untuk aplikasi. Jalankan SEKALI sebagai superuser sebelum `prisma migrate deploy`.
#   Docker: otomatis lewat /docker-entrypoint-initdb.d
#   Manual: POSTGRES_USER=postgres POSTGRES_DB=eduattend APP_DB_PASSWORD=... SYSTEM_DB_PASSWORD=... bash db/init/00-roles.sh
set -euo pipefail

: "${APP_DB_PASSWORD:?APP_DB_PASSWORD wajib diisi}"
: "${SYSTEM_DB_PASSWORD:?SYSTEM_DB_PASSWORD wajib diisi}"
DB_NAME="${POSTGRES_DB:-eduattend}"

psql -v ON_ERROR_STOP=1 -U "${POSTGRES_USER:-postgres}" -d "$DB_NAME" \
  -v app_pw="$APP_DB_PASSWORD" -v sys_pw="$SYSTEM_DB_PASSWORD" -v dbname="$DB_NAME" <<'SQL'
SELECT format('CREATE ROLE eduattend_app LOGIN PASSWORD %L NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE', :'app_pw')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eduattend_app') \gexec
SELECT format('CREATE ROLE eduattend_system LOGIN PASSWORD %L NOSUPERUSER BYPASSRLS NOCREATEDB NOCREATEROLE', :'sys_pw')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eduattend_system') \gexec
SELECT format('GRANT CONNECT ON DATABASE %I TO eduattend_app, eduattend_system', :'dbname') \gexec
SQL
