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

## Vercel (web) + hosting terpisah (API, worker, database)
Vercel menjalankan **hanya web Next.js** (`apps/web`). API NestJS, worker, dan PostgreSQL berjalan di layanan lain (mis. Railway atau Render). Browser hanya memanggil `https://sabwa.vercel.app/api/*`; Vercel meneruskannya ke API lewat `rewrites`, sehingga cookie sesi tetap satu origin.

1. Database (mis. Railway Postgres): jalankan `db/init/00-roles.sh` sebagai superuser (membuat role `eduattend_app` NOBYPASSRLS dan `eduattend_system` BYPASSRLS), lalu `npm run db:migrate` dengan `DATABASE_URL_MIGRATE`. Pastikan penyedia mengizinkan `BYPASSRLS`; bila tidak, pakai yang memberi akses superuser.
2. API: service dari `apps/api/Dockerfile` (konteks = akar repo). Env: `DATABASE_URL`, `DATABASE_URL_SYSTEM`, `JWT_SECRET`, `WEB_ORIGIN=https://sabwa.vercel.app`, `COOKIE_SECURE=true`, `TRUST_PROXY=1`, `WA_*`. Port memakai `PORT` otomatis.
3. Worker: service kedua dari image yang sama, perintah `node apps/api/dist/worker/main.js`, env yang sama.
4. Vercel: Root Directory `apps/web`, env `API_INTERNAL_URL=https://URL-API-ANDA` (harus ada **sebelum build**), lalu Deploy.
