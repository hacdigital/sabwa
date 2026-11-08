#!/usr/bin/env bash
# Menjalankan uji isolasi tenant terhadap database yang SUDAH dimigrasi. JANGAN dijalankan pada database produksi (memakai TRUNCATE tenants CASCADE).
# Pemakaian: SYS_URL=postgresql://eduattend_system:...@host/db APP_URL=postgresql://eduattend_app:...@host/db bash db/tests/run.sh
set -euo pipefail
: "${SYS_URL:?}"; : "${APP_URL:?}"
case "$SYS_URL" in *test*) ;; *) echo "Tolak: nama database harus mengandung 'test'"; exit 1;; esac
psql -v sys_url="$SYS_URL" -v app_url="$APP_URL" "$SYS_URL" -f "$(dirname "$0")/rls_test.sql"
