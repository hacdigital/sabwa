-- KHUSUS DEVELOPMENT LOKAL (tanpa Docker). Sandi di bawah sengaja sederhana; JANGAN dipakai di produksi.
-- Jalankan sebagai superuser postgres:  psql -U postgres -f db/init/dev-setup-windows.sql
CREATE DATABASE eduattend;
CREATE ROLE eduattend_app    LOGIN PASSWORD 'app_dev_pw' NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
CREATE ROLE eduattend_system LOGIN PASSWORD 'sys_dev_pw' NOSUPERUSER BYPASSRLS   NOCREATEDB NOCREATEROLE;
GRANT CONNECT ON DATABASE eduattend TO eduattend_app, eduattend_system;
