# Panduan Railway (database + API + worker) — langkah demi langkah

Tampilan Railway bisa berubah sedikit dari waktu ke waktu; nama menu di bawah adalah yang berlaku saat panduan ini ditulis. Biaya: Railway berbayar setelah kredit percobaan habis; cek halaman harga resmi mereka sebelum mendaftar.

Yang Anda siapkan dulu:
- Kode sudah ter-push ke https://github.com/hacdigital/sabwa
- `psql` terpasang (ikut PostgreSQL lokal Anda): `C:\Program Files\PostgreSQL\<versi>\bin\psql.exe`
- Catatan teks (Notepad) untuk menyimpan sandi.

Gunakan sandi HANYA huruf dan angka (tanpa @ : / # ? &) agar tidak merusak alamat koneksi.

## 1. Daftar
1. Buka https://railway.app → **Login** → **Login with GitHub** → **Authorize**.
2. Ikuti pendaftaran sampai masuk ke Dashboard.

## 2. Buat database
1. Klik **New Project** → **Deploy PostgreSQL**.
2. Tunggu kotak "Postgres" berstatus hijau (Deployed).
3. Klik kotak **Postgres** → tab **Variables**. Salin ke Notepad:
   - `DATABASE_PUBLIC_URL` → bentuknya `postgresql://postgres:SANDI@HOST:PORT/railway`. Catat **SANDI**, **HOST** (berakhiran `.proxy.rlwy.net`), **PORT** (angka).
   - `DATABASE_URL` → lihat bagian host-nya (biasanya `postgres.railway.internal`) dan port (biasanya `5432`).
   Jika `DATABASE_PUBLIC_URL` tidak ada: tab **Settings** → **Networking** → aktifkan **TCP Proxy** (port 5432), lalu kembali ke Variables.

## 3. Buat dua role database (sekali saja, dari laptop)
Buka **PowerShell** (jangan tutup sampai langkah 5 selesai):
```powershell
$env:PGPASSWORD="SANDI_DARI_LANGKAH_2"
& "C:\Program Files\PostgreSQL\16\bin\psql.exe" -h HOST -p PORT -U postgres -d railway
```
(ganti `16` sesuai versi Anda; HOST/PORT dari langkah 2). Prompt berubah menjadi `railway=#`. Tempel tiga baris ini (ganti dua sandi dengan buatan Anda, simpan di Notepad):
```sql
CREATE ROLE eduattend_app LOGIN PASSWORD 'SandiApp123abc' NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
CREATE ROLE eduattend_system LOGIN PASSWORD 'SandiSys456def' NOSUPERUSER BYPASSRLS NOCREATEDB NOCREATEROLE;
GRANT CONNECT ON DATABASE railway TO eduattend_app, eduattend_system;
```
Harus muncul `CREATE ROLE`, `CREATE ROLE`, `GRANT`. Lalu ketik `\q` Enter.

## 4. Buat tabel (migrasi)
Masih di PowerShell yang sama:
```powershell
cd D:\eduattend
$env:DATABASE_URL_MIGRATE="postgresql://postgres:SANDI@HOST:PORT/railway"
npm run db:migrate
```
Berhasil bila ada tulisan "All migrations have been successfully applied".

## 5. Buat akun super admin (tanpa data contoh)
```powershell
$env:DATABASE_URL_SYSTEM="postgresql://eduattend_system:SandiSys456def@HOST:PORT/railway"
$env:SUPERADMIN_EMAIL="hacdigitalfuture@gmail.com"
$env:SUPERADMIN_PASSWORD="SANDI_BARU_YANG_KUAT"
npm run db:superadmin
```
Muncul "Super admin siap: …". Sandi ini yang dipakai login di sabwa.vercel.app (disarankan beda dari sandi lokal). **Tutup jendela PowerShell** sekarang agar variabel tadi hilang dan tidak mengganggu pengembangan lokal.

## 6. Deploy API
1. Kembali ke project di Railway → klik **+ New** (atau **Create**) → **GitHub Repo** → pilih `hacdigital/sabwa`. Jika repo tidak muncul: **Configure GitHub App** → beri akses ke repo `sabwa`.
2. Klik kotak service baru → **Settings** → **Service Name**: ubah menjadi `api`.
3. Tab **Variables** → **Raw Editor** → tempel (ganti nilai berhuruf kapital/contoh):
```
RAILWAY_DOCKERFILE_PATH=apps/api/Dockerfile
NODE_ENV=production
DATABASE_URL=postgresql://eduattend_app:SandiApp123abc@postgres.railway.internal:5432/railway
DATABASE_URL_SYSTEM=postgresql://eduattend_system:SandiSys456def@postgres.railway.internal:5432/railway
JWT_SECRET=ISI_ACAK_PANJANG
WEB_ORIGIN=https://sabwa.vercel.app
COOKIE_SECURE=true
TRUST_PROXY=1
WA_PROVIDER=meta
WA_ACCESS_TOKEN=belum-diisi
```
   - `JWT_SECRET`: buat di PowerShell dengan `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`, salin hasilnya.
   - Host/port database: pakai yang tertera di `DATABASE_URL` Postgres (langkah 2) bila berbeda.
   - `WA_ACCESS_TOKEN=belum-diisi` hanya pengisi sementara agar API mau menyala; **tidak ada pesan WhatsApp yang terkirim** sampai token Meta sungguhan dipasang.
   Klik **Update Variables / Deploy**.
4. Tab **Deployments**: tunggu build selesai (beberapa menit). Berhasil bila log berisi "API berjalan di port …". Jika merah, klik deployment → **View Logs**, salin galatnya ke saya.
5. **Settings** → **Networking** → **Generate Domain**. Salin alamat, mis. `https://api-production-xxxx.up.railway.app`.
6. Uji di browser: `ALAMAT/health` harus menampilkan status ok.

## 7. Deploy worker (pengirim pesan)
1. **+ New** → **GitHub Repo** → `hacdigital/sabwa` lagi. Ganti nama service menjadi `worker`.
2. **Variables** → **Raw Editor** → tempel variabel yang SAMA seperti API (semua baris langkah 6.3).
3. **Settings** → **Deploy** → **Custom Start Command**: `node apps/api/dist/worker/main.js`.
4. Tanpa Generate Domain. Log berisi "Worker aktif …" tanda berhasil.

## 8. Lanjut ke Vercel
Bawa **alamat API** dari langkah 6.5 ke Vercel sebagai `API_INTERNAL_URL` (lihat `PANDUAN-UPDATE-DAN-DEPLOY.md` bagian C2).

## Masalah umum
- **migrate: "role eduattend_app does not exist"** → ulangi langkah 3 sebelum langkah 4.
- **API crash "JWT_SECRET…" / "WEB_ORIGIN…"** → variabel belum terisi/typo.
- **API crash "WA_ACCESS_TOKEN wajib"** → baris `WA_PROVIDER=meta` ada tetapi token kosong; isi `belum-diisi`.
- **Build gagal di tahap `npm install`/`build`** → kirim log; build penuh belum pernah saya jalankan di lingkungan saya.
- **Koneksi database ditolak dari laptop** → pastikan memakai alamat PUBLIC (`*.proxy.rlwy.net`), bukan `railway.internal` (itu hanya bisa dari dalam Railway).
