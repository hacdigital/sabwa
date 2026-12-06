# Panduan: pasang pembaruan → GitHub → Vercel (sabwa.vercel.app)

## A. Pasang pembaruan ke folder VS Code (D:\eduattend)
1. Tutup terminal yang menjalankan `dev:api`, `dev:worker`, `dev:web` (Ctrl+C).
2. Ekstrak `sabwa-update-fitur.zip` **ke drive D:\** (di dalam zip ada folder `eduattend`, sehingga otomatis menimpa D:\eduattend) dan pilih **Replace/timpa semua**. Zip ini tidak berisi `.env` dan `node_modules`, jadi pengaturan Anda aman.
3. Di terminal VS Code (PowerShell), dari `D:\eduattend`:
```powershell
npm install
cd apps/api; npx prisma generate; cd ../..
npm run db:migrate
npm run db:reset-seed
```
`db:migrate` menambah kolom hari ajar dan sambungan WhatsApp. `db:reset-seed` **menghapus data demo lalu mengisi ulang** (nomor sekolah demo & status WA ikut terisi). Lewati bila Anda sudah punya data yang ingin dipertahankan; cukup `db:migrate`, lalu atur tiap sekolah di tab WhatsApp.
4. Jalankan lagi tiga terminal: `npm run dev:api`, `npm run dev:worker`, `npm run dev:web`. Buka http://localhost:3000.
5. Cek cepat: tombol bulan/matahari (mode gelap) di pojok; login → absensi → "Hadirkan semua"; masuk sebagai super admin → Sekolah → buka sekolah → tab Siswa dan WhatsApp; admin sekolah → Pengaturan → Hari ajar.

## B. Push ke GitHub
Repo: https://github.com/hacdigital/sabwa
```powershell
cd D:\eduattend
git status
git add .
git commit -m "Mode gelap, hari ajar & libur, WhatsApp per sekolah, CRUD super admin"
git push origin main
```
- Belum ada git? `git init`, `git branch -M main`, `git remote add origin https://github.com/hacdigital/sabwa.git`, lalu langkah di atas.
- **Error 403** berarti akun GitHub yang tersimpan di VS Code/Windows bukan pemilik repo (sebelumnya akun `chandp12`). Pilihan: (1) undang akun itu sebagai Collaborator di Settings → Collaborators repo, atau (2) hapus kredensial lama: Windows → *Credential Manager* → *Windows Credentials* → hapus `git:https://github.com`, lalu push lagi dan login dengan akun pemilik repo (atau pakai Personal Access Token sebagai kata sandi).
- `.gitignore` sudah menolak `.env`; **jangan** meng-commit kata sandi/token. Cek dengan `git status` bahwa tidak ada `.env`.

## C. Deploy ke Vercel
Penting dan jujur: **Vercel hanya bisa menjalankan web (Next.js)**. API NestJS, worker pengirim pesan, dan database PostgreSQL **tidak bisa** di Vercel; harus di layanan lain. Tanpa itu, halaman publik dan login tampil, tetapi masuk aplikasi gagal.

Urutan yang benar: **database → API (+worker) → baru Vercel**.

### C1. Database + API di Railway (contoh; Render juga bisa)
1. railway.app → New Project → **Provision PostgreSQL**. Salin URL koneksinya (superuser).
2. Buat role aplikasi (sekali), dari PowerShell di `D:\eduattend` dengan `psql` yang terpasang bersama PostgreSQL lokal Anda:
```powershell
$env:PGPASSWORD="SANDI_POSTGRES_RAILWAY"
$env:POSTGRES_USER="postgres"; $env:POSTGRES_DB="railway"
$env:APP_DB_PASSWORD="buat_sandi_kuat_1"; $env:SYSTEM_DB_PASSWORD="buat_sandi_kuat_2"
```
lalu jalankan isi `db/init/00-roles.sh` lewat Git Bash (`bash db/init/00-roles.sh` dengan `PGHOST`/`PGPORT` Railway). Jika penyedia database menolak `BYPASSRLS`, pilih penyedia yang memberi superuser.
3. Migrasi: isi `DATABASE_URL_MIGRATE` di `.env` lokal dengan URL Railway, jalankan `npm run db:migrate`. Buat akun super admin dengan `SUPERADMIN_EMAIL`/`SUPERADMIN_PASSWORD` lalu `npm run db:seed` (bukan `reset-seed`).
4. Railway → New → GitHub Repo `hacdigital/sabwa` → **Service API**: Settings → Dockerfile path `apps/api/Dockerfile`. Variables:
   `DATABASE_URL` (role eduattend_app), `DATABASE_URL_SYSTEM` (role eduattend_system), `JWT_SECRET` (acak ≥32 karakter), `WEB_ORIGIN=https://sabwa.vercel.app`, `COOKIE_SECURE=true`, `TRUST_PROXY=1`, `WA_PROVIDER=mock` (sementara, untuk uji), `NODE_ENV=production`. Generate Domain → salin URL (mis. `https://sabwa-api.up.railway.app`).
5. **Service Worker**: duplikat service, Dockerfile sama, Start Command `node apps/api/dist/worker/main.js`, variabel sama.
   Catatan: API menolak `WA_PROVIDER=mock` di produksi. Untuk percobaan awal tanpa WhatsApp, lihat bagian "Uji tanpa Meta" di bawah.
6. Cek `https://URL-API/health`.

### C2. Web di Vercel
1. vercel.com → Add New → Project → Import `hacdigital/sabwa`.
2. **Root Directory: `apps/web`**. Framework: Next.js (otomatis).
3. Environment Variables: `API_INTERNAL_URL` = URL API Railway (tanpa garis miring di akhir). Harus diisi **sebelum** Deploy karena dibaca saat build.
4. Project Name isi `sabwa` → alamat `sabwa.vercel.app`. Jika nama sudah dipakai orang lain, Vercel menolak/menambah akhiran; saya tidak bisa memastikan ketersediaannya dari sini. Alternatif: Settings → Domains untuk domain sendiri.
5. Deploy. Setelah selesai, pastikan `WEB_ORIGIN` di API **persis** `https://sabwa.vercel.app` (tanpa garis miring), kalau tidak login ditolak (OriginGuard).
6. Uji: buka sabwa.vercel.app → mode gelap → Daftar PIC → login super admin.

### C3. Uji tanpa Meta
`WA_PROVIDER=mock` ditolak di produksi (sengaja, agar tidak mengira pesan terkirim). Untuk percobaan deploy, tetap bisa menguji seluruh aplikasi dengan menjalankan API di mode non-produksi (`NODE_ENV` tidak diisi `production`, `COOKIE_SECURE=true` tetap). Untuk produksi sungguhan isi token Meta (lihat `docs/WHATSAPP.md`).

### Masalah umum
- *Login gagal / 403 Origin*: `WEB_ORIGIN` tidak sama dengan alamat Vercel.
- *Semua `/api/*` 404/502*: `API_INTERNAL_URL` salah atau diisi setelah build → isi lalu Redeploy.
- *Cookie tidak tersimpan*: `COOKIE_SECURE=true` wajib dan akses lewat HTTPS.
- *Build gagal*: salin log Vercel ke saya; build penuh belum pernah saya jalankan di lingkungan saya (npm tidak tersedia), jadi galat tipe kecil mungkin muncul pertama kali di mesin Anda: `npm run typecheck` dan `npm run build` lokal lebih dulu.
