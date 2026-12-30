# AGENTS.md

Panduan lengkap arsitektur, kronologi investigasi bug, standar UI/UX & layout responsif, status database dummy, metodologi verifikasi, status Git, dan prosedur rollback untuk agen AI yang bekerja pada repository **SABWA / EduAttend** (`/home/ghiff/Documents/sabwa`).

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
  - **Belum dicatat ≠ Alpa:** pada absensi guru ([attendance.service.ts](apps/api/src/attendance/attendance.service.ts)), status `null` berarti belum dicatat admin pada tanggal tersebut (indikator abu-abu muda), terpisah dari `ALPA` (merah).

### Peta File Kunci
- Backend platform & absensi:
  - [apps/api/src/platform/platform.controller.ts](apps/api/src/platform/platform.controller.ts)
  - [apps/api/src/platform/platform.service.ts](apps/api/src/platform/platform.service.ts)
  - [apps/api/src/platform/lifecycle.service.ts](apps/api/src/platform/lifecycle.service.ts)
  - [apps/api/src/common/lib/service-period.ts](apps/api/src/common/lib/service-period.ts)
  - [apps/api/src/attendance/attendance.service.ts](apps/api/src/attendance/attendance.service.ts)
  - [apps/api/src/notifications/queue.service.ts](apps/api/src/notifications/queue.service.ts)
  - [apps/api/prisma/schema.prisma](apps/api/prisma/schema.prisma) & [apps/api/prisma/seed.ts](apps/api/prisma/seed.ts)
- Frontend shell, overlay, grafik, & halaman utama:
  - [apps/web/src/app/globals.css](apps/web/src/app/globals.css)
  - [apps/web/src/components/shell.tsx](apps/web/src/components/shell.tsx)
  - [apps/web/src/components/ui.tsx](apps/web/src/components/ui.tsx)
  - [apps/web/src/components/charts.tsx](apps/web/src/components/charts.tsx)
  - [apps/web/src/lib/format.ts](apps/web/src/lib/format.ts)
  - [apps/web/src/lib/api.ts](apps/web/src/lib/api.ts)
  - [apps/web/src/components/platform/parts.tsx](apps/web/src/components/platform/parts.tsx)
  - [apps/web/src/app/platform/sekolah/page.tsx](apps/web/src/app/platform/sekolah/page.tsx)
  - [apps/web/src/app/platform/sekolah/[id]/page.tsx](apps/web/src/app/platform/sekolah/%5Bid%5D/page.tsx)
  - [apps/web/src/app/platform/pengaturan/page.tsx](apps/web/src/app/platform/pengaturan/page.tsx)
  - [apps/web/src/app/platform/pendaftar/page.tsx](apps/web/src/app/platform/pendaftar/page.tsx)
  - [apps/web/src/app/platform/page.tsx](apps/web/src/app/platform/page.tsx)
  - [apps/web/src/components/platform/wa-panel.tsx](apps/web/src/components/platform/wa-panel.tsx)
  - [apps/web/src/components/platform/students-tab.tsx](apps/web/src/components/platform/students-tab.tsx)
  - [apps/web/src/components/platform/new-school.tsx](apps/web/src/components/platform/new-school.tsx)
  - [apps/web/src/app/(app)/dashboard/page.tsx](apps/web/src/app/(app)/dashboard/page.tsx)
  - [apps/web/src/app/(app)/admin/absensi-guru/page.tsx](apps/web/src/app/(app)/admin/absensi-guru/page.tsx)

---

## 2. Perintah Penting & Status Lingkungan Lokal

```bash
npm run dev:api          # NestJS API (port 4000)
npm run dev:worker       # Worker antrean WhatsApp/lifecycle
npm run dev:web          # Next.js web (port 3000)
npm run typecheck        # Prisma generate + tsc --noEmit (apps/api & apps/web)
npm test                 # Unit test library murni (apps/api, tsx --test)
npm run build -w apps/web
```

- **Status server lokal terakhir (`2026-12-30 18:10 WIB`):** sudah **bersih** dan berjalan dari `/home/ghiff/Documents/sabwa`:
  - `next dev -p 3000` (PID `911503/911550`) → port `3000`
  - `nest start --watch` (PID `911530/911733`) → port `4000`
  - `ts-node src/worker/main.ts` (PID `911481`)

> [!WARNING]
> **Pelajaran penting (proses lama dari folder Trash):**
> Sebelumnya terminal IDE (`fish`, PID `239291`) masih memiliki *working directory* di `/home/ghiff/.local/share/Trash/files/sabwa/`, sehingga setiap restart `dev:web`/`dev:api`/`dev:worker` di tab itu menjalankan kode lama (sempat menumpuk 3 set proses worker/API lama dan membuat `localhost:3000` tidak menampilkan perbaikan).
>
> **Selalu** verifikasi dengan `ps -eo pid,ppid,cmd | grep -E "next|nest|ts-node"` dan `ss -tlnp | grep -E ':3000|:4000'` sebelum men-debug UI lokal.

- Tool yang tersedia di lingkungan ini: `node` >= 20, `npm`, `chromium` (`159.0.8154.58`), `python3` dengan `websockets` (otomasi CDP headless tanpa Playwright), `ffmpeg`/`ffprobe`, dan `gdrive` CLI.
- Perubahan lokal belum otomatis ter-deploy ke `https://sabwa-theta.vercel.app` (perlu deploy ulang ke Vercel agar situs produksi ikut berubah).

---

## 3. Kronologi Lengkap Investigasi & Perbaikan

### Tahap 1 — Analisa `error fungsi.mp4` (`https://sabwa-theta.vercel.app/platform/sekolah`)
Video `30.07s` (`1092×614`), alur **Sudah aktivasi → Perpanjang SD Contoh Mentari** (`POST /platform/tenants/:id/renew` tidak bermasalah di backend). Ditemukan **4 akar masalah di frontend**:
1. **Backdrop modal terpotong seukuran kartu & melompat/berkedip saat hover berubah (`00:05–00:27`)** — `Modal` dirender di dalam `<article className="card card-hover !p-5">` / `<Panel>` yang memakai `hover:-translate-y-1`. Leluhur dengan `transform !== none` menciptakan *containing block* baru untuk `position: fixed`, sehingga backdrop menyusut (`317, 363 · 920×193`), ikut tergeser saat scroll (`y: -233`), lalu melompat penuh layar saat hover lepas.
2. **Fokus input dicuri kembali ke dialog tiap mengetik (`00:06–00:16`)** — `useEffect` di `Modal` memiliki dependency `[open, onClose]`, sementara pemanggil mengirim inline arrow function `onClose={() => setBill(null)}`. Ketik `1330889` hanya masuk **`"1"`**.
3. **Halaman di belakang modal tetap bisa di-scroll (`00:18–00:26`)** — lock di `document.body.style.overflow = 'hidden'` tidak efektif karena `html, body` menetapkan `overflow-x: clip` (`scrollY` melonjak ke `600`, dialog terdorong ke `y: -373`).
4. **Bingkai fokus oranye 3px di sekeliling dialog** — `:focus-visible` berada di luar `@layer`, sehingga mengalahkan utility Tailwind `outline-none` pada dialog dan `focus:outline-none` pada `.input`.

### Tahap 2 — Penambahan 10 Sekolah Dummy ke `eduattend`
Setelah perbaikan tahap 1 (portal + `onCloseRef` + scroll lock di `html` + `@layer base`), 10 sekolah dummy beserta seluruh data relasinya ditambahkan secara idempoten ke database lokal `eduattend` (rincian lengkap di Bagian 6).

### Tahap 3 — Analisa `VID_20261229_235754.mp4` (`http://localhost:3000/platform/sekolah`)
Video `45.81s` (`1920×1080`) masih menunjukkan error lama (flicker/ghosting di `Aktifkan SMK Teknologi Prima` & `Perpanjang SMP Harapan Bangsa`). Temuan:
1. Port `3000` masih dilayani `next dev` lama dari `~/.local/share/Trash/files/sabwa/`.
2. Ghosting/flicker GPU dari kombinasi `.card-hover` + `backdrop-blur-sm` berat + animasi `.fade`/`.pop`.
3. Belum ada **focus trap** (`Tab` bisa keluar ke elemen belakang modal).
4. Potensi *layout shift* horizontal karena belum ada `scrollbar-gutter: stable`.
5. Kartu daftar administratif terlalu bergerak (`.card-hover`).
6. State form `f` (`amount`, `note`) di `parts.tsx` tidak di-reset saat tutup/batal, dan error hanya berupa toast.
7. `::selection { background: #F5A524; }` terlihat mencolok saat mouse ter-drag ketika flicker.

### Tahap 4 — Pola Hybrid (`Drawer` + `Modal`) & Sidebar Kiri `fixed` *(committed di `9e5446b`)*
- Dipilih **pola Hybrid** untuk kesiapan SaaS produksi & integrasi **WhatsApp Business Cloud API (Meta)** real:
  - **`Drawer` (panel samping kanan)** untuk aktivasi, perpanjangan 6 bulan, dan alur operasional yang berkembang (nanti termasuk sambungan/uji WA).
  - **`Modal` / `Confirm` / `SecretDialog` (tengah)** untuk aksi destruktif (nonaktifkan sekolah, putuskan WA, hapus akun) dan kredensial sekali tampil.
- **Sidebar kiri desktop** diubah dari `sticky` ke **`fixed inset-y-0 left-0 z-30 w-[284px]`** dengan wrapper utama `lg:pl-[284px]`.
- Dari inspeksi screenshot `hybrid_2_drawer_inline_error.png`, toast merah kanan-bawah menutupi tombol footer saat error inline tampil → diperbaiki di [parts.tsx](apps/web/src/components/platform/parts.tsx) menjadi `if (inline) setErr(msg); else toast(msg, 'error');`.

### Tahap 5 — Resolusi Screenshot "Tampilan Masih Sama" (`2026-12-30 09:43 WIB`)
- Screenshot pengguna di `http://localhost:3000/platform/sekolah` masih menampilkan modal tengah blur lama dengan outline oranye dan sidebar tergeser.
- Pengecekan membuktikan shell terminal IDE (`fish`, PID `239291`) masih ber-cwd `/home/ghiff/.local/share/Trash/files/sabwa`, dan 3 set proses lama berjalan dari Trash (`next dev` PID `905882/905938`, API PID `493412/493561`).
- Diatasi dengan `pkill -f '/home/ghiff/.local/share/Trash/files/sabwa'`, pindah ke `/home/ghiff/Documents/sabwa`, restart ketiga server (`api`, `worker`, `web`), dan hard refresh `Ctrl + Shift + R`.

### Tahap 6 — Fix Crash `Runtime TypeError: Cannot read properties of null (reading 'length')` di `/platform/pengaturan` *(committed di `9e5446b`)*
- Error terjadi saat klik tab **Log aktivitas** di [pengaturan/page.tsx](apps/web/src/app/platform/pengaturan/page.tsx).
- **Akar masalah:** `plans` dan `logs` memakai *conditional* `useApi(tab === 'log' ? '/platform/logs' : null)`. Saat halaman pertama dibuka di tab `Paket`, state awal `logs` adalah `{ data: null, loading: false, error: null }`. Ketika tab berpindah ke `Log aktivitas`, React merender 1 frame **sebelum `useEffect` di `useApi` sempat menjalankan `setLoading(true)`**. Kondisi lama `logs.loading && !logs.data ? <LoadingBlock /> : logs.error ? <ErrorBox /> : (...)` langsung melompat ke `logs.data!.length` saat `logs.data === null`.
- **Perbaikan:** ubah kondisi render `paket` dan `log` menjadi:
  ```tsx
  {tab === 'log' && (logs.error ? <ErrorBox message={logs.error} onRetry={logs.reload} /> : !logs.data ? <LoadingBlock /> : ( ... ))}
  ```
  dan hapus non-null assertion `!.`.

### Tahap 7 — Fix Indikator Warna Kehadiran Guru pada Tampilan Kepala Sekolah *(uncommitted)*
- Pada `/admin/absensi-guru` ([absensi-guru/page.tsx](apps/web/src/app/(app)/admin/absensi-guru/page.tsx)), tampilan baca-saja `KEPSEK` sebelumnya merender `<Badge>{t.status ?? 'Belum dicatat'}</Badge>` tanpa prop `tone`, sehingga **semua** status selalu tampil abu-abu dan tidak memakai warna `STATUS_STYLE`.
- **Perbaikan:**
  - [ui.tsx](apps/web/src/components/ui.tsx): perluas `StatusChip` dengan prop opsional `emptyLabel = 'Belum diisi'`, fallback aman `!status || !STATUS_STYLE[status]`, serta titik indikator warna senada dengan `Badge`.
  - [absensi-guru/page.tsx](apps/web/src/app/(app)/admin/absensi-guru/page.tsx): ganti `<Badge>{t.status ?? 'Belum dicatat'}</Badge>` menjadi `<StatusChip status={t.status} emptyLabel="Belum dicatat" />`.
  - Mapping warna `STATUS_STYLE` ([format.ts](apps/web/src/lib/format.ts)): `HADIR` teal (`#0E7C7B`), `SAKIT` biru (`#2F5FD0`), `IZIN` kuning/oranye (`#F5A524`), `ALPA` merah (`#C23A32`), `TERLAMBAT` ungu (`#6B4F9E`), `DINAS` abu gelap (`#52686B`), dan `null` (`Belum dicatat`) tetap abu-abu muda.

### Tahap 8 — Fixed Top Navbar (Desktop & Mobile) & Cegah Overscroll *(uncommitted)*
- Kedua navbar atas (`<header className="topbar">` desktop dan navbar mobile `lg:hidden`) sebelumnya memakai `sticky top-0`, sehingga saat scroll/tarikan paksa (*rubber-band overscroll*) dari atas ke bawah muncul celah kosong di atas navbar.
- **Perbaikan:**
  - [shell.tsx](apps/web/src/components/shell.tsx):
    - Desktop topbar: `fixed top-0 right-0 left-[284px] z-20 h-16 ... isolate`.
    - Mobile topbar: `fixed top-0 inset-x-0 z-30 ... h-14 no-print isolate`.
    - Wrapper konten utama: `pt-14 lg:pt-16 lg:pl-[284px]` (banner & `<main>` selalu tepat di bawah navbar, 56px mobile / 64px desktop, tidak tertimpa).
    - `SupportBanner`: `sticky top-14 lg:top-16 z-10` (menempel rapi di bawah navbar fixed).
  - [globals.css](apps/web/src/app/globals.css): tambah `overscroll-behavior-y: none;` pada `html, body`.

### Tahap 9 — Responsivitas Mobile Dashboard Kepala Sekolah *(uncommitted)*
- Dari 2 screenshot mobile dashboard kepala sekolah:
  - Kartu `Kehadiran siswa hari ini` menampilkan `Sparkline` bertitik yang mengganggu tampilan.
  - 4 `StatCard` menumpuk 1 kolom besar.
  - Kartu `Kehadiran guru` (`BarChart` 5 batang), `Jam pelajaran hari ini` (`Ring` + daftar sejajar horizontal), dan `Pesan WhatsApp hari ini` (tautan `Kelola`) meluap dan terpotong ke kanan karena `Panel` sebagai grid item tidak punya `min-w-0`.
- **Perbaikan:**
  - [dashboard/page.tsx](apps/web/src/app/(app)/dashboard/page.tsx): hapus prop `spark` (dan variabel `spark`); ubah grid 4 `StatCard` menjadi `grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-5` dengan `min-w-0`; ubah layout `Jam pelajaran hari ini` menjadi `flex-col sm:flex-row sm:items-center gap-4 sm:gap-5 min-w-0` (`Ring` terpusat di mobile, `max-h-36 sm:max-h-28`); tambah `whitespace-nowrap` pada `Kelola` di `Pesan WhatsApp hari ini`; seragamkan gap grid menjadi `gap-4 sm:gap-6`.
  - [ui.tsx](apps/web/src/components/ui.tsx): rampingkan `StatCard` di mobile (`!p-3.5 sm:!p-5 h-full min-w-0 flex flex-col`, blob `w-20 h-20 sm:w-28 sm:h-28`, ikon `w-10 h-10 sm:w-12 sm:h-12`, angka `text-[26px] sm:text-[34px]`, label `text-xs sm:text-sm`, hint `mt-auto`).
  - [charts.tsx](apps/web/src/components/charts.tsx): tambah `min-w-0 overflow-hidden` pada `Panel`, `flex-1 min-w-0` + `break-words` pada judul/subjudul, `shrink-0` pada slot `action`; rapatkan `BarChart` di mobile (`gap-2 sm:gap-5`, `text-[11px] sm:text-xs`).

---

## 4. Standar UI/UX, Overlay, & Data Fetching (Wajib Diikuti)

1. **Shell `fixed` di [shell.tsx](apps/web/src/components/shell.tsx):**
   - Sidebar desktop: `fixed inset-y-0 left-0 z-30 w-[284px] ... h-[100dvh] isolate`.
   - Navbar desktop: `fixed top-0 right-0 left-[284px] z-20 h-16 ... isolate`.
   - Navbar mobile: `fixed top-0 inset-x-0 z-30 ... h-14 no-print isolate`.
   - Wrapper konten utama wajib memiliki offset `pt-14 lg:pt-16 lg:pl-[284px]`.
   - `SupportBanner` wajib `sticky top-14 lg:top-16 z-10`.
   - Jangan kembalikan sidebar atau topbar ke `sticky`.
2. **Aturan teknis `Modal` & `Drawer` di [ui.tsx](apps/web/src/components/ui.tsx):**
   - Gunakan helper bersama `useOverlayBehavior(open, mounted, ref, onCloseRef, busyRef)`: portal ke `document.body` (guard `mounted`), simpan `onClose` & `busy` di `useRef`, focus trap (`Tab` / `Shift+Tab`), `Escape`/backdrop close guard `!busyRef.current`, scroll lock di `document.documentElement.style.overflow` dengan `openModalCount`/`prevHtmlOverflow`, serta restore fokus hanya bila `prev?.isConnected` dengan `{ preventScroll: true }`.
   - Jangan memakai `backdrop-blur-sm` berat pada overlay full-screen (`Modal`: `bg-[rgba(6,54,59,0.52)]`, `Drawer`: `bg-[rgba(6,54,59,0.4)]`).
   - Teruskan prop `busy` ke `Modal`/`Drawer`/`Confirm`.
3. **Aturan form dalam overlay:**
   - Reset state form & error saat dibuka maupun ditutup.
   - Tampilkan error API inline (`ErrorBox`) **tanpa** duplikasi toast (agar toast tidak menutupi tombol footer).
4. **Aturan CSS global di [globals.css](apps/web/src/app/globals.css):**
   - `:focus-visible` **wajib** dibungkus dalam `@layer base { ... }`.
   - `html` memakai `scrollbar-gutter: stable;`.
   - `html, body` memakai `max-width: 100%; overflow-x: clip; overscroll-behavior-y: none;`.
   - Gunakan `.drawer-in` (GPU-composited) untuk animasi `Drawer`.
   - Hindari `.card-hover` (`hover:-translate-y-1`) pada daftar administratif padat (`/platform/sekolah`).
5. **Aturan grafik, kartu, & responsivitas mobile:**
   - Semua komponen `Panel` (grid item) wajib memiliki `min-w-0 overflow-hidden` agar tidak pernah mendorong lebar layar di mobile (`360px`). Slot `action` wajib dibungkus `shrink-0`.
   - Grid ringkasan `StatCard` memakai `grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-5` agar tampil ramping 2×2 di mobile.
   - Indikator status kehadiran (siswa maupun guru) **wajib** memakai `StatusChip` (berbasis `STATUS_STYLE` / `STATUS_LABEL` di [format.ts](apps/web/src/lib/format.ts)), bukan `<Badge>` polos tanpa `tone`.
6. **Aturan `useApi` conditional:**
   - Setiap pemanggilan `useApi(cond ? path : null)` **wajib** menggunakan guard `error ? <ErrorBox /> : !data ? <LoadingBlock /> : (...)` — **bukan** `loading && !data` — dan **hindari** operator non-null assertion `!.` (karena ada 1 frame render sebelum `useEffect` mengaktifkan `loading = true`).

---

## 5. Rincian Perubahan Kode

### A. Sudah di-commit di `9e5446b` (branch `fix-panel-kontrak-activity`)
| File | Perubahan |
|---|---|
| `apps/web/src/app/globals.css` | `@layer base { :focus-visible }`, `scrollbar-gutter: stable`, `@keyframes drawer-in` / `.drawer-in`. |
| `apps/web/src/components/shell.tsx` | Sidebar desktop dari `sticky` → `fixed` + `lg:pl-[284px]`. |
| `apps/web/src/components/ui.tsx` | Portal `document.body`, `useOverlayBehavior` (focus trap, `Escape` guard `!busy`, scroll lock `html`, `onCloseRef`/`busyRef`), `Drawer`, `Confirm` prop `busy`, hapus `backdrop-blur-sm` berat. |
| `apps/web/src/components/platform/parts.tsx` | Alur aktivasi/perpanjangan ke `Drawer` kanan (`addMonthsPreview`, estimasi `+6 bulan`, status WA, reset form, `busy` guard, inline `ErrorBox` tanpa toast duplikat). |
| `apps/web/src/app/platform/sekolah/page.tsx` | Ganti `card-hover` dengan transisi shadow/border tenang. |
| `apps/web/src/app/platform/sekolah/[id]/page.tsx` | Teruskan `serviceEnd` dan `waStatus` ke `<SchoolActions />`. |
| `apps/web/src/app/platform/pengaturan/page.tsx` | Guard `!plans.data` / `!logs.data` dan hapus `!.` (fix crash tab `Log aktivitas`). |
| `AGENTS.md`, `package-lock.json`, `apps/web/tsconfig.tsbuildinfo` | Dokumentasi awal dan artefak lock/buildinfo. |

### B. Perubahan aktif di working tree (belum di-commit)
| File | Perubahan |
|---|---|
| [apps/web/src/components/ui.tsx](apps/web/src/components/ui.tsx) | Perluas `StatusChip` (`emptyLabel`, fallback aman, dot indikator); rampingkan `StatCard` di mobile (`!p-3.5 sm:!p-5`, `h-full min-w-0 flex flex-col`, ikon/teks proporsional). |
| [apps/web/src/app/(app)/admin/absensi-guru/page.tsx](apps/web/src/app/(app)/admin/absensi-guru/page.tsx) | Ganti `<Badge>{t.status ?? 'Belum dicatat'}</Badge>` dengan `<StatusChip status={t.status} emptyLabel="Belum dicatat" />` untuk tampilan `KEPSEK`. |
| [apps/web/src/components/shell.tsx](apps/web/src/components/shell.tsx) | Ubah navbar atas desktop & mobile menjadi `fixed`, wrapper konten utama `pt-14 lg:pt-16 lg:pl-[284px]`, dan `SupportBanner` menjadi `sticky top-14 lg:top-16 z-10`. |
| [apps/web/src/app/globals.css](apps/web/src/app/globals.css) | Tambah `overscroll-behavior-y: none;` pada `html, body`. |
| [apps/web/src/components/charts.tsx](apps/web/src/components/charts.tsx) | `Panel`: `min-w-0 overflow-hidden`, `flex-1 min-w-0` + `break-words`, slot `action` `shrink-0`. `BarChart`: gap/label mobile lebih rapat (`gap-2 sm:gap-5`, `text-[11px] sm:text-xs`). |
| [apps/web/src/app/(app)/dashboard/page.tsx](apps/web/src/app/(app)/dashboard/page.tsx) | Hapus `spark` dari `Kehadiran siswa hari ini`; grid 4 `StatCard` menjadi `grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-5`; layout `Jam pelajaran hari ini` bertumpuk di mobile (`flex-col sm:flex-row`); `whitespace-nowrap` pada `Kelola`. |

*(Belum diubah pada seluruh sesi ini: `apps/api/**` — logika backend sudah benar.)*

---

## 6. Database Lokal `eduattend` & Data Dummy

- **Aturan seed:** [apps/api/prisma/seed.ts](apps/api/prisma/seed.ts) **khusus development** (menolak berjalan bila `NODE_ENV=production`). Untuk menambah data tanpa menghapus data eksisting, gunakan skrip idempoten berbasis `DATABASE_URL_SYSTEM` (cek keunikan `slug` / `refCode`).
- **Kondisi awal sebelum penambahan dummy:** 1 sekolah (`SMP Contoh Nusantara`, `slug: smp-contoh`, `NPSN 00000000`, `wa: NONE`, 10 user, 6 guru, 5 kelas, 5 mapel, 60 siswa, 60 ortu, 50 jadwal, 0 absensi/nilai/periode/notifikasi) + 1 pendaftaran PIC (`SBW-20261222-E53RD`, `SDN Larangan Selatan 1`). Super admin eksisting: `platform@eduattend.test` dan `admin@eduattend.local`.
- **10 sekolah dummy yang ditambahkan** (via skrip idempoten `add_10_dummy_schools.mjs` di luar repo):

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

- **Isi tiap sekolah dummy:** 1 Admin + 1 Kepsek + 10 Guru, 12 kelas, 10 mapel, 120 penugasan, 240 jadwal tanpa bentrok, 10 wali kelas, 240 siswa aktif, 240 kontak ortu (nomor fiktif `+62855...`), tahun ajaran `2026/2027` (`Ganjil` aktif, `Genap`), 3 hari libur (`2026-08-17`, `2026-12-25`, `2027-01-01`), paket `STANDARD`, dan 1 pendaftaran PIC (`SBW-20261229-DMY01`–`10`). Untuk 9 sekolah berjalan (selain `SMK Teknologi Prima`), diisi juga 20 hari sekolah absensi harian & guru, 5 hari terakhir sesi/absensi mapel untuk 2 kelas sampel, nilai lengkap (`UH` 20%, `UTS` 30%, `UAS` 50%), serta riwayat notifikasi final.
- **Total baris database setelah penambahan:**
  - `tenants`: **11** · `users`: **130** · `teacher_profiles`: **106**
  - `school_classes`: **125** · `subjects`: **105** · `homeroom_assignments`: **102**
  - `teaching_assignments`: **1.225** · `teaching_schedules`: **2.450**
  - `student_profiles`: **2.460** · `parent_contacts`: **2.460**
  - `daily_attendance`: **43.200** · `teacher_attendance`: **1.800**
  - `lesson_sessions`: **486** · `lesson_records`: **9.720**
  - `grade_categories`: **3.600** · `grade_records`: **64.800**
  - `service_periods`: **12** · `school_registrations`: **11**
  - `notification_queue`: **59** (`35 DELIVERED`, `22 SENT`, `2 FAILED`, **`0 PENDING`** — sengaja tanpa `PENDING` agar worker tidak mengirim ulang ke nomor fiktif).
- **Kredensial akun dummy:** 120 email akun sekolah dummy dengan kata sandi awal `Demo12345!` tercatat di `akun-demo.csv` (sudah masuk `.gitignore`, ukuran `11925` byte).

---

## 7. Metodologi & Hasil Verifikasi

Semua pengujian UI dilakukan di headless Chromium via CDP (`python3` + `websockets`) dengan API di-mock di browser (`Fetch.enable`) agar database tidak termodifikasi.

### A. Modal Portal (`verify_modal.py`, desktop `1280×720`)
| Skenario | Sebelum | Sesudah |
|---|---|---|
| Induk DOM backdrop | Dalam `<article class="card-hover">` | `document.body` |
| Ukuran backdrop saat kartu di-hover | `317, 363 · 920×193` (terpotong) | `0, 0 · 1280×720` (penuh viewport) |
| Posisi dialog saat hover | `521, 224` | `384, 124` (terpusat) |
| Ketik `1330889` | **`"1"`** (fokus dicuri) | **`"1330889"`** (tetap di `INPUT`) |
| Outline dialog saat mengetik | `solid 3px rgb(245, 165, 36)` | `solid 2px rgba(0, 0, 0, 0)` |
| `scrollY` setelah mouse wheel `600px` | **`600`** (`y: -373`) | **`0`** (terkunci, `y: 124`) |
| Setelah tutup | `overflow` di `body` tidak efektif | Scroll normal (`300px`), `Escape` menutup, `Tab` ke **Tutup** ber-outline `3px` |

### B. Hybrid `Drawer` + `Modal` + Sidebar `fixed` (`verify_hybrid.py`, desktop `1280×720`)
- Sidebar kiri (`initial`, scroll `500px`, overflow stress `2400px`, saat `Drawer` & `Confirm` terbuka): selalu `position: fixed`, `(0, 0)`, `284×720`.
- Backdrop `Drawer`: `document.body`, `(0, 0) 1270×720`, `backdropFilter: none`; panel kanan `x: 810, w: 460, right: 1270, h: 720`.
- Ketik `1330889` utuh, focus trap `Tab` 8× (`100%` di dalam drawer), error API `400` tampil inline (`drawerStillOpen: true`, tanpa toast duplikat setelah penyempurnaan), `Escape` + buka ulang me-reset form, submit sukses `200` menutup drawer dan memulihkan overflow (`clip visible`), `Confirm` modal terpusat (`379, 205 · 512×310`).

### C. Responsivitas Mobile Dashboard Kepala Sekolah (`verify_mobile_dash.py`, mobile `360×800`)
- `vw: 360`, `docScrollW: 360` (**nol** *horizontal overflow*).
- Mobile navbar: `position: fixed`, `headerBottom: 56`, konten utama tepat di bawah `ServiceBanner` (`mainTop: 136`).
- 4 `StatCard`: grid **`2×2`**, ukuran seragam **`158×166px`**, **`hasSpark: false`**.
- Seluruh 7 `Panel` (termasuk *Kehadiran guru*, *Jam pelajaran hari ini*, dan *Pesan WhatsApp hari ini*): lebar seragam **`328px`** (`left: 16`, `right: 344`), `overflowX: false`, semua label/tombol **Kelola** utuh di dalam kartu.

### D. Pemeriksaan Typecheck, Test & Build
- Commit `9e5446b`: `npm run typecheck` lulus, `npm test` **13/13** lulus, `npm run build -w apps/web` **29/29** halaman sukses.
- Perubahan working tree terbaru (Tahap 7–9): `npm run typecheck -w apps/web` **lulus** pada setiap tahap. *(Jalankan `npm run build -w apps/web` sebelum merge/deploy final.)*

---

## 8. Status Git, Artefak Scratch & Prosedur Rollback

- **Branch aktif:** `fix-panel-kontrak-activity` (sinkron dengan `origin/fix-panel-kontrak-activity` di commit `9e5446b` — *"Fixxing Panel Kontrak & Log Activity SA"*).
- **Perubahan uncommitted saat ini:**
  - `apps/web/src/app/(app)/admin/absensi-guru/page.tsx`
  - `apps/web/src/app/(app)/dashboard/page.tsx`
  - `apps/web/src/app/globals.css`
  - `apps/web/src/components/charts.tsx`
  - `apps/web/src/components/shell.tsx`
  - `apps/web/src/components/ui.tsx`
  - `apps/web/tsconfig.tsbuildinfo` *(berubah otomatis oleh `tsc --noEmit`; jangan ikut commit)*
- **Artefak kerja sementara (di luar repo Git):** `/home/ghiff/.gemini/antigravity/brain/75495b39-24de-492f-8a60-5ff9cbafa54e/scratch/`
  - `error_fungsi.mp4`, `vid_235754.mp4`, `frames/`, `contact_sheet.jpg`, `vid2/`
  - `add_10_dummy_schools.mjs`
  - `verify_modal.py`, `verify_hybrid.py`, `verify_mobile_dash.py`
  - `verify/`, `verify_hybrid/`, `verify_mobile/` (`mob_1_stats.png`, `mob_2_cards.png`, `mob_3_wa.png`)
  - `rollback_backup/` & `rollback_drawer.sh`

### Opsi Rollback
1. **Rollback perubahan uncommitted Tahap 7–9 saja** (kembali bersih ke commit `9e5446b`):
   ```bash
   git checkout -- apps/web/src/app/\(app\)/admin/absensi-guru/page.tsx apps/web/src/app/\(app\)/dashboard/page.tsx apps/web/src/app/globals.css apps/web/src/components/charts.tsx apps/web/src/components/shell.tsx apps/web/src/components/ui.tsx
   ```
2. **Rollback tahap `Drawer` & sidebar `fixed` saja** (kembali ke salinan sebelum Tahap 4):
   ```bash
   bash /home/ghiff/.gemini/antigravity/brain/75495b39-24de-492f-8a60-5ff9cbafa54e/scratch/rollback_drawer.sh && git checkout -- apps/web/src/app/platform/sekolah/\[id\]/page.tsx
   ```
3. **Rollback penuh seluruh perubahan ke `main` (`89ee3ca`):**
   ```bash
   git diff main -- apps/web/src/   # tinjau dulu sebelum revert
   ```

---

## 9. Checklist & Catatan Lanjutan untuk Agen Berikutnya

- Sebelum debugging UI lokal, pastikan `localhost:3000`/`4000` berasal dari `/home/ghiff/Documents/sabwa`, bukan folder Trash.
- **Minor UX yang bisa dirapikan jika diminta:**
  - Pada legenda `Donut` di mobile `360px` (`grid-cols-2`), label `Terlambat` sedikit terpotong menjadi `Terla...`.
  - [apps/web/src/app/platform/pendaftar/page.tsx](apps/web/src/app/platform/pendaftar/page.tsx#L39) masih memakai `list.data!.map(...)` — aman saat ini karena fetch selalu aktif, namun sebaiknya hindari `!.` bila diubah ke conditional `useApi`.
- **Integrasi WhatsApp Meta real:** migrasikan alur konfigurasi/uji kirim pada [wa-panel.tsx](apps/web/src/components/platform/wa-panel.tsx) (bila diakses dari daftar sekolah) ke `Drawer` dengan `ErrorBox` inline tanpa duplikasi toast dan prop `busy`.
- **Kandidat migrasi `Modal` → `Drawer` berikutnya:** form kompleks di `/platform/sekolah/[id]/page.tsx`, `students-tab.tsx`, dan `new-school.tsx` (sementara `Confirm` & `SecretDialog` tetap di tengah).
- Sebelum commit/deploy: jalankan `npm run typecheck`, `npm test`, dan `npm run build -w apps/web`, serta verifikasi visual di Chromium (desktop `1280×720` & mobile `360×800`).
