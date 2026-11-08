# Arsitektur

```
Browser (PWA) ──/api/*──> Next.js rewrite ──> NestJS API ──> PostgreSQL (role eduattend_app, RLS)
                                         Worker (proses sama kode) ──> PostgreSQL (role eduattend_system untuk pemindaian)
                                                          └──> WhatsApp Cloud API (Meta)
```

## Isolasi tenant
- Setiap tabel tenant punya `tenant_id` dan kebijakan RLS `tenant_id = app_tenant_id()` (`FORCE ROW LEVEL SECURITY`).
- `PrismaService.forTenant(tenantId, fn)` membuka transaksi dan menjalankan `set_config('app.tenant_id', id, true)` sebelum query apa pun. Tanpa itu, query tenant tidak mengembalikan baris.
- `SystemPrismaService` (role BYPASSRLS) hanya dipakai untuk login, modul platform, dan pemindai antrean. Pembatasannya ada di kode, bukan di database (lihat RISIKO).

## Integritas data di database
- Jadwal: `EXCLUDE USING gist` (btree_gist) mencegah bentrok guru/kelas/ruang pada hari dan rentang menit yang sama.
- Wali kelas: indeks unik parsial, satu aktif per kelas dan per guru per tahun ajaran.
- Riwayat (audit, revisi absensi, riwayat nilai, perubahan jadwal, percobaan kirim) tidak bisa di-UPDATE/DELETE oleh role aplikasi.

## Autentikasi
JWT dalam cookie httpOnly SameSite=Lax; `JwtAuthGuard` memuat ulang pengguna tiap permintaan (cache 10 detik), memeriksa tenant aktif dan status langganan. `OriginGuard` memeriksa Origin/Referer pada metode tidak aman. Login dibatasi 8/menit. Kata sandi bcrypt cost 12; kata sandi sementara wajib diganti.

## Alur notifikasi
1. Menyimpan absensi memanggil `QueueSyncService` **di dalam transaksi yang sama**: status ALPA membuat baris antrean idempoten (kunci unik), perubahan status membatalkan baris PENDING, dan bila sudah terkirim, ditandai `followupNeeded`.
2. Worker mengklaim baris dengan `FOR UPDATE SKIP LOCKED`, memvalidasi ulang sumber/kontak/kuota/langganan (tx1), mengirim di luar transaksi, lalu mencatat hasil (tx2) dengan backoff eksponensial; melewati batas percobaan menjadi FAILED.
3. Jaminan: **at-least-once**. Bila worker mati antara kirim dan catat, pesan bisa terkirim dua kali.
4. Webhook Meta memverifikasi HMAC `X-Hub-Signature-256` atas raw body.

## Frontend
Semua panggilan lewat `/api` (satu origin). Service worker minimal: tidak menyimpan `/api` maupun data; offline hanya menampilkan halaman `/offline`. Menu disembunyikan per peran sebagai kenyamanan; keamanan ada di backend.
