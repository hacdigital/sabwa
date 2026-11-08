# Status verifikasi
| Bagian | Status |
|---|---|
| Migrasi SQL, RLS, constraint jadwal, wali kelas | **Diuji** dengan PostgreSQL lokal (`db/tests`) |
| Library murni (telepon, waktu, nilai, CSV, sandi, tanda tangan, template, backoff) | **Diuji**, 10 tes lulus |
| API NestJS (TypeScript) | Hanya cek tipe dengan stub; **belum build/dijalankan** |
| Web Next.js | Hanya cek tipe dengan stub; **belum build/dijalankan** |
| Prisma schema vs SQL | Ditulis selaras; `prisma generate` belum dijalankan |
| WhatsApp Meta, webhook | **Belum diuji** dengan akun Meta sungguhan |
| Docker | **Belum dibangun** |
Langkah: `npm install` → `npm run typecheck` → `npm run build` → migrasi → seed → jalankan tes → uji manual alur absensi alpa → pesan masuk antrean.
