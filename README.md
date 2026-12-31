# EduAttend

SaaS multi-sekolah untuk absensi (guru, harian, per mata pelajaran), penilaian, laporan, dan kabar otomatis ke orang tua lewat WhatsApp.

[Panduan mengganti nama aplikasi di web, Excel, dan PDF](docs/GANTI-NAMA-APLIKASI.md)

**Stack:** NestJS 10 + Prisma 6 (API) · Next.js 15 / React 19 / Tailwind (web, PWA) · PostgreSQL 16 dengan Row-Level Security · worker terpisah (antrean di PostgreSQL, tanpa Redis).

> **Status verifikasi (jujur):** SQL/RLS dan library murni sudah diuji. Kode TypeScript API dan web **belum pernah dikompilasi atau dijalankan** (lingkungan pembuatan tidak bisa mengunduh paket npm). Langkah pertama Anda adalah `npm install && npm run build` dan memperbaiki kesalahan kompilasi kecil yang mungkin muncul. Lihat `docs/STATUS-VERIFIKASI.md`.

## Struktur
```
apps/api      NestJS API + worker (src/worker) + Prisma (prisma/)
apps/web      Next.js (App Router), PWA
db/init       pembuatan role database (eduattend_app, eduattend_system)
db/tests      tes SQL untuk RLS, constraint jadwal, dsb.
docs/         arsitektur, keputusan, risiko, deployment
```

## Jalankan dengan Docker
```bash
cp .env.example .env        # isi semua nilai GANTI (sandi, JWT_SECRET, WEB_ORIGIN)
docker compose up -d --build
```
Layanan `migrate` menjalankan migrasi memakai `DATABASE_URL_MIGRATE` (superuser). API/worker memakai role `eduattend_app` yang **tidak** bisa melewati RLS. Web di port 3000: pasang reverse proxy HTTPS di depannya. Compose menjalankan `NODE_ENV=production`, sehingga HTTPS (`COOKIE_SECURE=true`) dan penyedia WhatsApp nyata wajib. Untuk mencoba tanpa itu, pakai mode pengembangan lokal di bawah.

## Pengembangan lokal (tanpa Docker)
Prasyarat: Node 20+, PostgreSQL 16.
```bash
createdb eduattend
POSTGRES_USER=postgres POSTGRES_DB=eduattend APP_DB_PASSWORD=app SYSTEM_DB_PASSWORD=sys bash db/init/00-roles.sh
cp .env.example .env   # sesuaikan URL ke localhost; WA_PROVIDER=mock
npm install
export $(grep -v '^#' .env | xargs)
DATABASE_URL=$DATABASE_URL_MIGRATE npm run db:migrate
npm run db:seed        # data contoh (hanya development!)
npm run dev:api & npm run dev:worker & npm run dev:web
```
Web: http://localhost:3000 · Swagger (non-produksi): http://localhost:4000/docs

Seed membuat super admin (dari `SUPERADMIN_EMAIL` / `SUPERADMIN_PASSWORD` di `.env`) dan 4 sekolah contoh (tiap sekolah: 1 admin, 1 kepsek, 10 guru, 15 kelas x 20 siswa). Daftar email dan kata sandi awal semua akun sekolah ditulis ke `akun-demo.csv` (tidak ikut Git). Membangun ulang dari nol: `npm run db:reset-seed` (menghapus semua data development). **Jangan jalankan seed di produksi.**

## Tes
```bash
npm test                                   # library murni (tsx --test)
SYS_URL=postgresql://... APP_URL=postgresql://... bash db/tests/run.sh   # RLS & constraint; DB harus bernama *test*
npm run typecheck
```

## Peran
| Peran | Ringkas |
|---|---|
| PLATFORM_ADMIN | sekolah, paket, pembayaran manual (`/platform`) |
| ADMIN | data master, jadwal, absensi guru, koreksi (wajib alasan), notifikasi, pengaturan |
| KEPSEK | dasbor, laporan, melihat; menetapkan wali kelas |
| GURU | absensi mapel, nilai; bila wali kelas: absensi harian & rekap kelas |
| SISWA | pasif (tanpa login) |

## Hal yang harus Anda lakukan sebelum produksi
1. Compile dan perbaiki (lihat status verifikasi), jalankan tes.
2. Daftarkan template pesan di Meta Business dan isi `WA_TEMPLATE_*` (pesan yang dimulai sekolah wajib template). Lihat `docs/WHATSAPP.md`.
3. Atur harga/kuota paket di dasbor platform (nilai awal 0).
4. Atur backup database (`docs/DEPLOYMENT.md`).
5. Tinjau `docs/RISIKO.md`.
