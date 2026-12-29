# WhatsApp di SABWA — cara kerja, pemasangan, dan alur per sekolah

## 1. Gambaran sederhana
SABWA tidak "membuka WhatsApp" di ponsel. Aplikasi memakai **WhatsApp Business Platform (Cloud API)** milik Meta: aplikasi (server) mengirim permintaan HTTPS ke Meta, lalu Meta mengirim pesan WhatsApp dari **nomor sekolah** ke nomor orang tua.

```
Guru/Admin simpan absensi → SABWA catat siswa ALPA → antrean pesan
→ worker membaca antrean pada jam kirim → Meta Cloud API → WhatsApp orang tua
```
Yang Anda beli/daftar bukan "satu API key ajaib", melainkan akses ke Cloud API lewat akun Meta Business. Biaya pesan ditentukan Meta (lihat halaman harga resmi WhatsApp Business Platform; jangan mengandalkan angka dari sumber lain karena berubah). Pesan yang dimulai sekolah wajib memakai **template** yang sudah disetujui Meta.

## 2. Tiga hal yang dipasang, dan DI MANA
| Apa | Dari mana | Disimpan di |
|---|---|---|
| **Token akses permanen** (satu untuk seluruh SABWA) | Meta Business → System User → Generate token (izin `whatsapp_business_messaging`, `whatsapp_business_management`) | Variabel lingkungan server API & worker: `WA_ACCESS_TOKEN` |
| **Phone Number ID** (satu per sekolah) | WhatsApp Manager → Phone numbers → nomor sekolah | Aplikasi SABWA: **Super admin → Sekolah → tab WhatsApp** (disimpan di tabel `tenants.wa_phone_number_id`) |
| **Nama template** yang disetujui | WhatsApp Manager → Message templates | `WA_TEMPLATE_DAILY`, `WA_TEMPLATE_LESSON`, `WA_TEMPLATE_DIGEST` |

Token **tidak pernah** ditaruh di kode, di GitHub, atau di Vercel (web). Ia hanya ada di server API/worker.

## 3. Alur dari pendaftaran sampai pesan terkirim
1. Calon sekolah mengisi **Daftar PIC**: nomor PIC **dan nomor telepon/WhatsApp sekolah** (wajib). Nomor sekolah disimpan dalam format E.164 (+62…).
2. Super admin membuat sekolah dari pendaftar → nomor sekolah ikut terisi.
3. Super admin menekan **Aktifkan** (setelah pembayaran). Sistem:
   - mode `mock` (pengembangan): nomor **langsung tersambung otomatis**;
   - mode `meta` (produksi): status sekolah **"Menunggu sambungan"**.
4. **Langkah manual yang tidak bisa dilewati (aturan Meta):** nomor sekolah harus didaftarkan ke WhatsApp Business Platform di akun Meta Anda, dan Meta mengirim **kode OTP (SMS/telepon) ke nomor itu**. Karena itu SABWA *tidak bisa* menyambungkan nomor secara 100% otomatis tanpa keterlibatan pemilik nomor. Setelah OTP dimasukkan, salin **Phone Number ID**.
5. Super admin membuka **Sekolah → WhatsApp**, mengisi Phone Number ID (opsional: uji kirim ke ponsel sendiri), tekan **Sambungkan**. Notifikasi otomatis sekolah ikut diaktifkan.
6. Mulai saat itu, siswa **alpa** otomatis memicu pesan ke orang tua yang kontaknya sudah terverifikasi.

Catatan nomor: nomor yang dipakai di Cloud API tidak boleh sedang aktif di aplikasi WhatsApp biasa/Business App (harus dihapus dulu dari sana atau memakai nomor baru). Tanyakan ke sekolah sebelum mendaftar.

## 4. Jam dan kalimat pesan (saat ini otomatis)
- **Jam kirim:** otomatis 17:00 WIB (kolom `sendTime`, tampil sebagai informasi di Pengaturan admin). Pengaturan jam oleh admin bisa dibuka nanti.
- **Kalimat:** memakai template bawaan (`common/lib/message.ts`) untuk pratinjau, dan template Meta yang disetujui untuk pengiriman sungguhan. Isi pesan: nama siswa, tanggal, keterangan, nama sekolah.
- **Tidak ada pesan di hari libur.** Jika saat pesan akan dikirim hari itu Sabtu/Minggu (menurut "Hari ajar" sekolah) atau tanggal libur di kalender, pesan **ditunda** ke jam kirim pada hari ajar berikutnya, tidak dikirim saat libur. Absensi dan jadwal juga tertutup pada hari tersebut.
- Pesan hanya untuk siswa ALPA, ke kontak yang terverifikasi dan sudah setuju menerima WhatsApp.
- Bila sekolah dinonaktifkan super admin, pesan yang masih antre dibatalkan.

## 5. Batasan yang jujur
- Template wajib disetujui Meta dulu (biasanya perlu waktu; tidak dijamin lolos pada percobaan pertama).
- Akun Meta Business bisa diminta verifikasi bisnis untuk batas kirim yang lebih tinggi.
- Pesan gagal bila nomor orang tua tidak punya WhatsApp atau memblokir; statusnya tercatat dan admin dapat mencoba ulang.
- Server perlu terhubung internet stabil untuk mengirim.

## 6. Menguji sebelum produksi
1. `WA_PROVIDER=mock` untuk pengembangan lokal (tidak mengirim apa pun; log saja).
2. Produksi: `WA_PROVIDER=meta`, isi token & template. Webhook callback URL untuk API Railway adalah `https://sabwa-api-production.up.railway.app/webhooks/whatsapp` (tanpa `/api`; controller NestJS memakai route `webhooks/whatsapp` dan API tidak memasang global prefix). `WA_VERIFY_TOKEN` harus sama dengan Verify Token di Meta. `WA_APP_SECRET` (Meta App Dashboard → App Settings → Basic → App Secret) wajib diisi pada service `SABWA-API` untuk memvalidasi header `X-Hub-Signature-256` pada POST webhook. Jangan taruh token atau App Secret di GitHub, Vercel, atau chat.
3. Gunakan **Uji kirim** pada tab WhatsApp sekolah ke ponsel Anda sendiri sebelum menyalakan untuk orang tua.
4. `WA_PROVIDER=mock` ditolak start di produksi.

Template Utility (bahasa `id`) dengan **4 variabel berurutan**: {{1}} nama siswa, {{2}} tanggal (DD-MM-YYYY), {{3}} keterangan, {{4}} nama sekolah. Contoh isi: "Yth. Orang tua/wali, {{1}} tercatat tidak hadir pada {{2}} ({{3}}) di {{4}}. Mohon konfirmasi ke sekolah."
