# AGENTS.md

Panduan lengkap arsitektur, kronologi investigasi bug, standar UI/UX & overlay, status database dummy, metodologi verifikasi, dan prosedur rollback untuk agen AI yang bekerja pada repository **SABWA / EduAttend** (`/home/ghiff/Documents/sabwa`).

---

## 1. Ringkasan Proyek & Arsitektur

- **Nama produk:** SABWA / EduAttend (SaaS multi-sekolah untuk absensi guru, absensi harian, absensi per mata pelajaran, penilaian, laporan, dan notifikasi WhatsApp otomatis ke orang tua).
- **Stack:** Monorepo npm workspaces:
  - `apps/api`: NestJS 10 + Prisma 6 + worker antrean berbasis PostgreSQL (tanpa Redis).
  - `apps/web`: Next.js 15 (`15.5.28`, App Router) + React 19 + Tailwind CSS 3 (PWA).
  - Database: PostgreSQL 16 (`eduattend` di `localhost:5432`) dengan Row-Level Security (RLS).
- **Bahasa UI & pesan:** Bahasa Indonesia.
- **Role database terpisah:**
  - `eduattend_app` — dibatasi RLS per sekolah (dipakai operasi sekolah biasa).
  - `eduattend_system` — bypass RLS (dipakai `SystemPrismaService` untuk super admin & worker, env `DATABASE_URL_SYSTEM`).
  - `DATABASE_URL_MIGRATE` — superuser PostgreSQL untuk migrasi/reset schema.
- **Routing API browser:** selalu lewat rewrite `/api/*` di [apps/web/next.config.mjs](apps/web/next.config.mjs) ke `API_INTERNAL_URL` (bawaan `http://localhost:4000`) sehingga cookie sesi httpOnly tidak lintas-origin.
- **Aturan produk inti (wajib dipertahankan):**
  - Sistem **tidak pernah** menonaktifkan sekolah secara otomatis saat jatuh tempo ([lifecycle.service.ts](apps/api/src/platform/lifecycle.service.ts) hanya mencatat log peringatan).
  - Hanya tindakan eksplisit `PLATFORM_ADMIN` di [platform.service.ts](apps/api/src/platform/platform.service.ts) (`POST /platform/tenants/:id/deactivate`) yang menonaktifkan sekolah.
  - Aktivasi/perpanjangan menambah **6 bulan kalender** (dengan penjepitan akhir bulan lewat `addMonths` di [service-period.ts](apps/api/src/common/lib/service-period.ts)). Bila diperpanjang sebelum jatuh tempo, `renewalStart` dihitung dari tanggal berakhir saat ini (sisa hari tidak hilang); bila sudah lewat, dihitung dari sekarang.

### Peta File Kunci
- Backend platform & masa layanan:
  - [apps/api/src/platform/platform.controller.ts](apps/api/src/platform/platform.controller.ts)
  - [apps/api/src/platform/platform.service.ts](apps/api/src/platform/platform.service.ts)
  - [apps/api/src/platform/lifecycle.service.ts](apps/api/src/platform/lifecycle.service.ts)
  - [apps/api/src/common/lib/service-period.ts](apps/api/src/common/lib/service-period.ts)
  - [apps/api/src/notifications/queue.service.ts](apps/api/src/notifications/queue.service.ts)
  - [apps/api/prisma/schema.prisma](apps/api/prisma/schema.prisma) & [apps/api/prisma/seed.ts](apps/api/prisma/seed.ts)
- Frontend shell, overlay, & platform sekolah:
  - [apps/web/src/app/globals.css](apps/web/src/app/globals.css)
  - [apps/web/src/components/shell.tsx](apps/web/src/components/shell.tsx)
  - [apps/web/src/components/ui.tsx](apps/web/src/components/ui.tsx)
  - [apps/web/src/components/platform/parts.tsx](apps/web/src/components/platform/parts.tsx)
  - [apps/web/src/app/platform/sekolah/page.tsx](apps/web/src/app/platform/sekolah/page.tsx)
  - [apps/web/src/app/platform/sekolah/[id]/page.tsx](apps/web/src/app/platform/sekolah/%5Bid%5D/page.tsx)
  - [apps/web/src/app/platform/page.tsx](apps/web/src/app/platform/page.tsx)
  - [apps/web/src/components/platform/wa-panel.tsx](apps/web/src/components/platform/wa-panel.tsx)
  - [apps/web/src/components/platform/students-tab.tsx](apps/web/src/components/platform/students-tab.tsx)
  - [apps/web/src/components/platform/new-school.tsx](apps/web/src/components/platform/new-school.tsx)
  - [apps/web/src/lib/api.ts](apps/web/src/lib/api.ts)

---

## 2. Perintah Penting & Peringatan Lingkungan Lokal

```bash
npm run dev:api          # NestJS API (port 4000)
npm run dev:worker       # Worker antrean WhatsApp/lifecycle
npm run dev:web          # Next.js web (port 3000)
npm run typecheck        # Prisma generate + tsc --noEmit (apps/api & apps/web)
npm test                 # Unit test library murni (apps/api, tsx --test)
npm run build -w apps/web
```

> [!WARNING]
> **Proses lama dari folder Trash sempat berjalan di komputer lokal!**
> Saat investigasi berlangsung, pengecekan `ps -ef | grep -E "next|nest|worker"` menemukan proses lama berjalan dari `/home/ghiff/.local/share/Trash/files/sabwa/`:
> - `next dev -p 3000` (yang membuat `http://localhost:3000` terus menampilkan kode lama tanpa perbaikan saat video kedua direkam).
> - Dua set `npm run dev:worker` & `nest start --watch` lama (tercatat PID `493215/493387/493412` dan `857566/857751/857779`).
>
> **Selalu** periksa proses aktif sebelum men-debug UI di `localhost:3000`. Jika port `3000` masih dipakai proses Trash, jangan asumsikan perbaikan gagal — hentikan proses lama dari Trash atau jalankan instance uji terisolasi di port lain (mis. `npm run dev -w apps/web -- -p 3001`).

- Tool yang tersedia di lingkungan ini: `node` >= 20, `npm`, `chromium` (`159.0.8154.58`), `python3` dengan `websockets` (untuk otomasi CDP headless tanpa Playwright), `ffmpeg`/`ffprobe`, dan `gdrive` CLI.
- Perubahan lokal belum otomatis ter-deploy ke `https://sabwa-theta.vercel.app` (perlu deploy ulang ke Vercel agar situs produksi ikut berubah).

---

## 3. Kronologi Investigasi & Akar Masalah

### Tahap 1 — Analisa `error fungsi.mp4` (`https://sabwa-theta.vercel.app/platform/sekolah`)
Video berdurasi `30.07s` (`1092×614`) memperlihatkan alur **Sudah aktivasi → Perpanjang SD Contoh Mentari** (`POST /platform/tenants/:id/renew` tidak bermasalah di backend). Ditemukan **4 akar masalah di frontend**:

1. **Backdrop modal terpotong seukuran kartu & melompat/berkedip saat hover berubah (`00:05–00:27`)**
   - `Modal` di [ui.tsx](apps/web/src/components/ui.tsx) dirender langsung di dalam `<article className="card card-hover !p-5">` ([sekolah/page.tsx](apps/web/src/app/platform/sekolah/page.tsx)) serta `<Panel>` ([charts.tsx](apps/web/src/components/charts.tsx)) yang memakai `.card-hover` (`hover:-translate-y-1`).
   - Sesuai spesifikasi CSS, leluhur dengan `transform !== none` menciptakan *containing block* dan *stacking context* baru untuk `position: fixed`, sehingga backdrop menyusut hanya menutupi 1 kartu (`317, 363 · 920×193`), ikut bergeser saat scroll (`y: -233`), lalu melompat penuh layar saat kursor meninggalkan kartu.
2. **Fokus input dicuri kembali ke kotak modal setiap mengetik (`00:06–00:16`)**
   - `useEffect` di `Modal` memiliki dependency `[open, onClose]`, sementara pemanggil di [parts.tsx](apps/web/src/components/platform/parts.tsx) mengirim inline arrow function `onClose={() => setBill(null)}`.
   - Tiap ketikan memicu re-render parent → referensi `onClose` baru → `useEffect` jalan ulang → `ref.current?.focus()` menarik fokus kembali ke `<div role="dialog">`. Saat direproduksi mengetik `1330889`, hanya **`"1"`** yang masuk.
3. **Halaman di belakang modal tetap bisa di-scroll (`00:18–00:26`)**
   - `Modal` mengunci scroll lewat `document.body.style.overflow = 'hidden'`, padahal [globals.css](apps/web/src/app/globals.css) menetapkan `html, body { max-width: 100%; overflow-x: clip; }`. Karena `overflow-x` pada `<html>` bukan `visible`, lock pada `<body>` tidak dipropagasikan ke viewport (`scrollY` tetap melonjak ke `600` dan dialog terdorong keluar layar ke `y: -373`).
4. **Bingkai fokus oranye 3px di sekeliling seluruh dialog modal**
   - `:focus-visible { outline: 3px solid #F5A524; outline-offset: 2px; }` berada di luar `@layer`, sehingga mengalahkan utility Tailwind `outline-none` pada `<div role="dialog">` dan `focus:outline-none` pada `.input`.

### Tahap 2 — Penambahan 10 Sekolah Dummy ke `eduattend`
Setelah perbaikan tahap 1 (portal + `onCloseRef` + scroll lock di `html` + `@layer base`), 10 sekolah dummy beserta seluruh data relasinya ditambahkan secara idempoten ke database lokal `eduattend` (rincian lengkap di Bagian 6).

### Tahap 3 — Analisa `VID_20261229_235754.mp4` (`http://localhost:3000/platform/sekolah`)
Video berdurasi `45.81s` (`1920×1080`) masih menunjukkan error parah (flicker/ghosting di `Aktifkan SMK Teknologi Prima` dan `Perpanjang SMP Harapan Bangsa`). Temuan analisa menyeluruh:
1. **Penyebab utama error lama masih muncul:** browser membuka `http://localhost:3000`, yang masih dilayani proses `next dev` lama dari `~/.local/share/Trash/files/sabwa/`, bukan dari repo aktif `/home/ghiff/Documents/sabwa/`.
2. **Ghosting & flicker GPU:** kombinasi `.card-hover` (`hover:-translate-y-1`) + `backdrop-blur-sm` pada overlay besar + animasi `.fade`/`.pop` (`scale` + `translateY`) memicu *re-rasterize* layer GPU berulang-ulang.
3. **Focus trap belum ada:** `Tab` masih bisa keluar ke elemen di belakang modal.
4. **Potensi *layout shift* horizontal:** mengunci scroll tanpa `scrollbar-gutter: stable` menggeser konten ~10–15px saat scrollbar hilang.
5. **Kartu daftar administratif terlalu bergerak:** `.card-hover` (`hover:-translate-y-1`) melelahkan di daftar 11+ sekolah.
6. **Inkonsistensi reset form & visibilitas error:** state `f` (`amount`, `note`) di `parts.tsx` hanya di-reset saat submit berhasil (tidak saat ditutup via `X`/klik luar/`Escape`), dan error hanya berupa toast yang hilang otomatis.
7. **Teks tersorot kuning (`::selection { background: #F5A524; }`):** terlihat mencolok saat mouse ter-drag tanpa sengaja ketika terjadi flicker.

### Tahap 4 — Keputusan Arsitektur Jangka Panjang (SaaS + WhatsApp Meta Real)
Dipilih **pola Hybrid**:
- **Slide-Over `Drawer` (panel kanan)** untuk form/alur operasional yang berpotensi berkembang bersama integrasi WhatsApp Business Cloud API (Meta) dan membutuhkan konteks daftar: aktivasi sekolah, perpanjangan 6 bulan, serta kandidat berikutnya untuk sambungan/uji WhatsApp.
- **`Modal` / `Confirm` / `SecretDialog` (tengah)** untuk aksi destruktif berisiko tinggi (nonaktifkan sekolah, putuskan WA, hapus akun) dan kredensial sekali tampil.
- **Sidebar kiri desktop wajib `fixed`** agar tidak pernah bergeser akibat scroll, overflow, atau bug konten utama.

---

## 4. Standar UI/UX & Overlay (Wajib Diikuti)

1. **Sidebar desktop harus `fixed`:**
   - Di [shell.tsx](apps/web/src/components/shell.tsx), `<aside>` memakai `fixed inset-y-0 left-0 z-30 w-[284px] text-white p-5 h-screen h-[100dvh] overflow-y-auto overflow-x-hidden overscroll-contain isolate`.
   - Wrapper konten utama memakai `min-w-0 min-h-screen flex flex-col lg:pl-[284px]`.
   - Jangan kembalikan `<aside>` ke `sticky` di dalam flex container karena lebih rentan terhadap bug overflow/scroll konten utama.
2. **Aturan teknis `Modal` & `Drawer` di [ui.tsx](apps/web/src/components/ui.tsx):**
   - Gunakan helper bersama `useOverlayBehavior(open, mounted, ref, onCloseRef, busyRef)`:
     - Render selalu via `createPortal(..., document.body)` dengan guard `mounted` (aman SSR Next.js).
     - Simpan `onClose` dan `busy` di `useRef` agar inline arrow function dari parent tidak mereset `useEffect` / mencuri fokus.
     - Terapkan **focus trap** (`Tab` / `Shift+Tab`) di dalam `ref.current`.
     - Tutup lewat `Escape` atau klik backdrop **hanya bila `!busyRef.current`**.
     - Kunci scroll di `document.documentElement.style.overflow = 'hidden'` memakai penghitung `openModalCount` dan simpan/pulihkan `prevHtmlOverflow`.
     - Pulihkan fokus ke elemen pemicu hanya bila `prev?.isConnected` dengan `{ preventScroll: true }`.
   - Jangan memakai `backdrop-blur-sm` berat pada overlay full-screen (`Modal` memakai `bg-[rgba(6,54,59,0.52)]`, `Drawer` memakai `bg-[rgba(6,54,59,0.4)]`).
   - Teruskan prop `busy` ke `Modal`/`Drawer`/`Confirm` untuk mencegah penutupan dan *double-submit* selama request berlangsung.
3. **Aturan form dalam overlay ([parts.tsx](apps/web/src/components/platform/parts.tsx) dan form baru):**
   - Selalu **reset state form & error** saat overlay dibuka maupun ditutup.
   - Tampilkan error API **inline** (`ErrorBox`) di dalam drawer/modal — **jangan** diduplikasi ke toast ketika error sudah tampil inline, karena toast kanan-bawah akan menutupi tombol footer (`Batal` / submit).
4. **Aturan CSS global ([globals.css](apps/web/src/app/globals.css)):**
   - `:focus-visible` **wajib** dibungkus di dalam `@layer base { ... }` agar tidak mengalahkan utility Tailwind `outline-none` pada dialog/input.
   - `html` memakai `scrollbar-gutter: stable;` untuk mencegah geser layout horizontal saat scrollbar dikunci.
   - Gunakan `.drawer-in` (`translateX(100%) → translateX(0)`, GPU-composited) untuk animasi panel samping kanan.
   - Hindari `.card-hover` (`hover:-translate-y-1`) pada kartu daftar administratif padat (seperti `/platform/sekolah`); gunakan transisi shadow/border tenang (`transition duration-200 hover:shadow-lift hover:border-brand/25`).

---

## 5. Rincian Perubahan Kode Aktif

| File | Perubahan yang Diterapkan |
|---|---|
| [apps/web/src/app/globals.css](apps/web/src/app/globals.css) | Bungkus `:focus-visible` dalam `@layer base`; tambah `scrollbar-gutter: stable;` pada `html`; tambah `@keyframes drawer-in` dan `.drawer-in`. |
| [apps/web/src/components/shell.tsx](apps/web/src/components/shell.tsx) | Ubah `<aside>` desktop dari `sticky` ke `fixed inset-y-0 left-0 z-30 w-[284px] ... isolate`; ubah wrapper root & konten utama ke `lg:pl-[284px]`. |
| [apps/web/src/components/ui.tsx](apps/web/src/components/ui.tsx) | Tambah `createPortal`, `openModalCount`/`prevHtmlOverflow`, `useOverlayBehavior` (focus trap `Tab`/`Shift+Tab`, `Escape` guard `!busy`, scroll lock di `html`, `onCloseRef`/`busyRef`), komponen baru `Drawer`, hapus `backdrop-blur-sm` berat dari overlay `Modal`/`Drawer`, dan teruskan prop `busy` di `Confirm`. |
| [apps/web/src/components/platform/parts.tsx](apps/web/src/components/platform/parts.tsx) | Ubah alur **Aktifkan / Aktifkan kembali / Sudah aktivasi (Perpanjang)** menjadi `Drawer` kanan dengan helper `addMonthsPreview`, ringkasan status layanan, estimasi berakhir baru (`+6 bulan` kalender), status WhatsApp, reset form saat buka/tutup, `busy` guard, serta `ErrorBox` inline **tanpa** duplikasi toast (`if (inline) setErr(msg); else toast(msg, 'error');`). **Nonaktifkan sekarang** tetap memakai `Confirm` modal tengah. |
| [apps/web/src/app/platform/sekolah/page.tsx](apps/web/src/app/platform/sekolah/page.tsx) | Ganti `card card-hover !p-5` pada `<article>` dengan `card !p-5 transition duration-200 hover:shadow-lift hover:border-brand/25`. |
| [apps/web/src/app/platform/sekolah/[id]/page.tsx](apps/web/src/app/platform/sekolah/%5Bid%5D/page.tsx) | Teruskan `serviceEnd: s.serviceEnd` dan `waStatus: s.wa?.status` ke `<SchoolActions />`. |

*(Belum diubah pada sesi ini: `apps/api/**` — logika backend tidak bermasalah. `apps/web/src/app/platform/page.tsx` tidak disentuh untuk menjaga cakupan perubahan tetap minimal; `serviceEnd` & `waStatus` bersifat opsional di `SchoolActions`.)*

---

## 6. Database Lokal `eduattend` & Data Dummy

- **Aturan seed:** [apps/api/prisma/seed.ts](apps/api/prisma/seed.ts) **khusus development** (menolak berjalan bila `NODE_ENV=production`). Untuk menambah data tanpa menghapus data eksisting, gunakan skrip idempoten berbasis `DATABASE_URL_SYSTEM` (cek keunikan `slug` / `refCode`).
- **Kondisi awal sebelum penambahan dummy:** 1 sekolah (`SMP Contoh Nusantara`, `slug: smp-contoh`, `NPSN 00000000`, `wa: NONE`, 10 user, 6 guru, 5 kelas, 5 mapel, 60 siswa, 60 ortu, 50 jadwal, 0 absensi/nilai/periode/notifikasi) + 1 pendaftaran PIC (`SBW-20261222-E53RD`, `SDN Larangan Selatan 1`). Super admin eksisting: `platform@eduattend.test` dan `admin@eduattend.local`.
- **10 sekolah dummy yang ditambahkan** (via skrip idempoten di luar repo, tanpa mengubah data eksisting):

| # | Nama Sekolah | Slug | NPSN | Jenjang | Status Layanan | WA | Email Admin |
|---|---|---|---|---|---|---|---|
| 1 | SD Negeri Mentari Pagi | `sdn-mentari-pagi` | `20210001` | SD | `AKTIF` (~60 hari berjalan) | `CONNECTED` | `admin@sdnmentaripagi.test` |
| 2 | SD Islam Al-Azhar Contoh | `sd-islam-al-azhar-contoh` | `20210002` | SD | `SEGERA_BERAKHIR` (~22 hari lagi) | `CONNECTED` | `admin@sdialazhar.test` |
| 3 | SMP Negeri 1 Nusantara Jaya | `smpn1-nusantara-jaya` | `20210003` | SMP | `SEGERA_BERAKHIR` (~6 hari lagi) | `CONNECTED` | `admin@smpn1nusantarajaya.test` |
| 4 | SMP Harapan Bangsa | `smp-harapan-bangsa` | `20210004` | SMP | `AKTIF` (perpanjangan 1×) | `CONNECTED` | `admin@smpharapanbangsa.test` |
| 5 | MTs Al-Hikmah Cendekia | `mts-al-hikmah-cendekia` | `20210005` | MTs | `PERLU_KONFIRMASI` (lewat 5 hari) | `PENDING` | `admin@mtsalhikmah.test` |
| 6 | SMA Cendekia Mandiri | `sma-cendekia-mandiri` | `20210006` | SMA | `JATUH_TEMPO` (lewat ~12 jam) | `CONNECTED` | `admin@smacendekiamandiri.test` |
| 7 | SMA Negeri 3 Bhinneka | `sman3-bhinneka` | `20210007` | SMA | `AKTIF` (perpanjangan 2×) | `CONNECTED` | `admin@sman3bhinneka.test` |
| 8 | MA Daarul Ulum Teladan | `ma-daarul-ulum-teladan` | `20210008` | MA | `NONAKTIF` (lewat 20 hari) | `NONE` | `admin@madaarululum.test` |
| 9 | SMK Teknologi Prima | `smk-teknologi-prima` | `20210009` | SMK | `MENUNGGU_AKTIVASI` (belum aktif) | `PENDING` | `admin@smkteknologiprima.test` |
| 10 | SMK Karya Mandiri Utama | `smk-karya-mandiri-utama` | `20210010` | SMK | `AKTIF` (~90 hari berjalan) | `CONNECTED` | `admin@smkkaryamandiri.test` |

- **Isi tiap sekolah dummy:** 1 Admin + 1 Kepsek + 10 Guru, 12 kelas, 10 mapel, 120 penugasan, 240 jadwal tanpa bentrok, 10 wali kelas, 240 siswa aktif, 240 kontak ortu (nomor fiktif `+62855...`), tahun ajaran `2026/2027` (`Ganjil` aktif, `Genap`), 3 hari libur (`2026-08-17`, `2026-12-25`, `2027-01-01`), paket `STANDARD`, dan 1 pendaftaran PIC (`SBW-20261229-DMY01`–`10`). Untuk 9 sekolah yang sudah berjalan (selain `SMK Teknologi Prima`), diisi juga 20 hari sekolah absensi harian & guru, 5 hari terakhir sesi/absensi mapel untuk 2 kelas sampel, nilai lengkap (`UH` 20%, `UTS` 30%, `UAS` 50%), serta riwayat notifikasi final.
- **Total baris database setelah penambahan:**
  - `tenants`: **11** · `users`: **130** · `teacher_profiles`: **106**
  - `school_classes`: **125** · `subjects`: **105** · `homeroom_assignments`: **102**
  - `teaching_assignments`: **1.225** · `teaching_schedules`: **2.450**
  - `student_profiles`: **2.460** · `parent_contacts`: **2.460**
  - `daily_attendance`: **43.200** · `teacher_attendance`: **1.800**
  - `lesson_sessions`: **486** · `lesson_records`: **9.720**
  - `grade_categories`: **3.600** · `grade_records`: **64.800**
  - `service_periods`: **12** · `school_registrations`: **11**
  - `notification_queue`: **59** (`35 DELIVERED`, `22 SENT`, `2 FAILED`, **`0 PENDING`** — sengaja tanpa `PENDING` agar worker tidak mencoba mengirim ulang ke nomor fiktif).
- **Kredensial akun dummy:** seluruh 120 email akun sekolah dummy dengan kata sandi awal `Demo12345!` tercatat di `akun-demo.csv` (sudah masuk `.gitignore`, ukuran `11925` byte).

---

## 7. Metodologi & Hasil Verifikasi

Semua pengujian UI dilakukan di headless Chromium (`1280×720`) via CDP (`python3` + `websockets`) dengan API di-mock di browser (`Fetch.enable`) agar database tidak termodifikasi, dijalankan terhadap dev server bersih dari repo aktif (port `3001`, kemudian dihentikan setelah uji).

### A. Tahap 1 — Reproduksi vs Perbaikan `Modal` (`verify_modal.py`)
| Skenario | Sebelum | Sesudah |
|---|---|---|
| Induk DOM backdrop | Dalam `<article class="card-hover">` | `document.body` |
| Ukuran backdrop saat kartu di-hover | `317, 363 · 920×193` (terpotong) | `0, 0 · 1280×720` (penuh viewport) |
| Posisi dialog saat hover | `521, 224` (tidak terpusat) | `384, 124` (terpusat) |
| Ketik `1330889` di Nominal dibayar | **`"1"`** (fokus dicuri ke dialog) | **`"1330889"`** (tetap di `INPUT`) |
| Outline dialog saat mengetik | `solid 3px rgb(245, 165, 36)` | `solid 2px rgba(0, 0, 0, 0)` |
| `scrollY` setelah mouse wheel `600px` | **`600`** (dialog keluar ke `y: -373`) | **`0`** (terkunci di `y: 124`) |
| Setelah tutup | `overflow` di `body` tidak efektif | Scroll kembali normal (`300px`), `Escape` menutup, `Tab` ke tombol **Tutup** tetap ber-outline oranye `3px` |

### B. Tahap 2 — Verifikasi Hybrid `Drawer` + `Modal` + Sidebar `fixed` (`verify_hybrid.py`)
| Pengujian | Hasil |
|---|---|
| Sidebar kiri (`initial`, scroll `500px`, injeksi overflow `2400px`, saat `Drawer` & `Confirm` terbuka) | `position: fixed`, selalu tetap `(0, 0)`, `284×720` |
| Backdrop `Drawer` | `backdropInBody: true`, `(0, 0) 1270×720`, `backdropFilter: none` |
| Posisi `Drawer` | Menempel kanan (`x: 810, w: 460, right: 1270, h: 720`) |
| Ketik `1330889` | Utuh `"1330889"`, `activeIsInput: true`, tanpa outline oranye pada dialog |
| Focus trap `Tab` (8× tekan) | `focusTrapAllInside: true` |
| Simulasi error API `400` | `drawerStillOpen: true`, `ErrorBox` inline tampil (`"Contoh error API: nominal tidak valid"`) |
| Tutup `Escape` lalu buka ulang | Form ter-reset (`amount: ""`, `hasAlert: false`) |
| Submit sukses `200` | `drawerClosed: true`, `docOverflow: "clip visible"` |
| Modal `Confirm` **Nonaktifkan sekarang** | `backdropInBody: true`, `centered: true`, `(379, 205) 512×310` |

### C. Penyempurnaan dari Inspeksi Screenshot
- Pada screenshot `hybrid_2_drawer_inline_error.png`, ditemukan toast merah kanan-bawah menutupi tombol footer `Batal`/`Perpanjang 6 bulan` karena error diduplikasi ke inline + toast.
- Diperbaiki di [parts.tsx](apps/web/src/components/platform/parts.tsx) menjadi `if (inline) setErr(msg); else toast(msg, 'error');`.

### D. Hasil Build & Test Akhir
- `npm run typecheck` (`apps/api` + `apps/web`): **lulus**
- `npm test` (`apps/api`): **13/13 lulus**
- `npm run build -w apps/web`: **sukses** (`29/29` halaman, kompilasi & lint lulus)

---

## 8. Artefak Scratch, Status Git & Prosedur Rollback

- **Artefak kerja sementara (di luar repo Git):** `/home/ghiff/.gemini/antigravity/brain/75495b39-24de-492f-8a60-5ff9cbafa54e/scratch/`
  - `error_fungsi.mp4`, `vid_235754.mp4`, `frames/`, `contact_sheet.jpg`, `vid2/`
  - `add_10_dummy_schools.mjs` (skrip idempoten pembuat 10 sekolah dummy)
  - `verify_modal.py`, `verify_hybrid.py`, `verify/`, `verify_hybrid/`
  - `rollback_backup/` (salinan 5 file tepat sebelum implementasi `Drawer` & sidebar `fixed`) & `rollback_drawer.sh`
- **Status Git file termodifikasi saat `AGENTS.md` ini ditulis:**
  - Diubah oleh perbaikan UI sesi ini: `apps/web/src/app/globals.css`, `apps/web/src/components/ui.tsx`, `apps/web/src/components/shell.tsx`, `apps/web/src/components/platform/parts.tsx`, `apps/web/src/app/platform/sekolah/page.tsx`, `apps/web/src/app/platform/sekolah/[id]/page.tsx`.
  - File baru: `AGENTS.md`.
  - **Jangan ikut commit:** `apps/web/tsconfig.tsbuildinfo` (berubah otomatis oleh `tsc --noEmit`). `package-lock.json` sudah termodifikasi sebelumnya dan tidak disentuh.

### Opsi Rollback
1. **Rollback khusus tahap `Drawer` & sidebar `fixed` saja** (kembali ke kondisi perbaikan modal portal tahap 1):
   ```bash
   bash /home/ghiff/.gemini/antigravity/brain/75495b39-24de-492f-8a60-5ff9cbafa54e/scratch/rollback_drawer.sh && git checkout -- apps/web/src/app/platform/sekolah/\[id\]/page.tsx
   ```
2. **Rollback penuh seluruh perubahan UI ke commit Git awal:**
   ```bash
   git checkout -- apps/web/src/app/globals.css apps/web/src/components/ui.tsx apps/web/src/components/shell.tsx apps/web/src/components/platform/parts.tsx apps/web/src/app/platform/sekolah/page.tsx apps/web/src/app/platform/sekolah/\[id\]/page.tsx
   ```

---

## 9. Checklist untuk Agen Berikutnya

- Sebelum debugging UI lokal, pastikan tidak ada proses lama dari `~/.local/share/Trash/files/sabwa/` yang menguasai port `3000`/`4000`/worker.
- Untuk integrasi WhatsApp Meta real nanti, migrasikan alur konfigurasi/uji kirim pada [wa-panel.tsx](apps/web/src/components/platform/wa-panel.tsx) (bila diakses dari daftar sekolah) ke komponen `Drawer` agar konsisten dengan pola Hybrid, dengan `ErrorBox` inline tanpa duplikasi toast dan prop `busy`.
- Pertimbangkan migrasi bertahap `Modal` lain di `/platform/sekolah/[id]/page.tsx`, `students-tab.tsx`, dan `new-school.tsx` ke `Drawer` bila form bertambah kompleks, sambil tetap menjaga `Confirm` dan `SecretDialog` di tengah.
- Sebelum menyatakan perubahan UI selesai, verifikasi di Chromium headless (`fixed` sidebar, portal backdrop `0,0`, fokus input, focus trap `Tab`, scroll lock/unlock, reset form, inline error), lalu jalankan `npm run typecheck`, `npm test`, dan `npm run build -w apps/web`.
