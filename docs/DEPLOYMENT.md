# Deployment, backup, rollback
## Deploy
- Docker compose (lihat README). Letakkan Caddy/Nginx dengan HTTPS di depan web:3000; set `WEB_ORIGIN` ke URL publik, `COOKIE_SECURE=true`, `TRUST_PROXY=1`.
- Jangan buka port 5432 ke internet.
- Migrasi berjalan sebagai layanan `migrate` sebelum api/worker. Migrasi manual: `DATABASE_URL=$DATABASE_URL_MIGRATE npx prisma migrate deploy`.
## Backup
```bash
docker compose exec -T db pg_dump -U $POSTGRES_USER -Fc $POSTGRES_DB > backup-$(date +%F).dump
```
Jadwalkan harian, simpan di luar server, dan **uji restore** berkala:
```bash
createdb eduattend_restore && pg_restore -d eduattend_restore backup.dump
```
Role dan RLS ikut di dump skema; role perlu ada (db/init/00-roles.sh) sebelum restore.
## Rollback
Kembalikan image sebelumnya dengan `docker compose up -d --build` pada tag lama. Migrasi hanya maju: untuk rollback skema, restore backup sebelum migrasi. Selalu backup sebelum `migrate deploy`.
## Operasional
- Pantau `GET /health`, jumlah antrean PENDING/FAILED (dasbor platform), dan log worker.
- Worker boleh dijalankan lebih dari satu instance (SKIP LOCKED).
