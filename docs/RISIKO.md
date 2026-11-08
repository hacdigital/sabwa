# Risiko dan batasan yang diketahui
1. **Belum dikompilasi/dijalankan** di lingkungan pembuatan. Harapkan perbaikan kecil saat build pertama.
2. **Tanpa FK komposit tenant**: relasi antar-tabel tidak memaksa `tenant_id` sama di level FK. RLS tetap mencegah akses lintas tenant, tetapi data yang salah-tenant dari kode yang keliru tidak ditolak FK.
3. **Role sistem melewati RLS** dan dibatasi hanya oleh kode (login, platform, worker). Tinjau setiap penggunaan `SystemPrismaService`.
4. **WhatsApp**: pesan yang dimulai sekolah di luar jendela 24 jam wajib memakai template yang disetujui Meta (`WA_TEMPLATE_*`). Kredensial WA bersifat platform (satu pengirim bersama), bukan per sekolah.
5. **At-least-once**: pesan ganda sangat jarang tetapi mungkin.
6. **Pembayaran manual saja**; tidak ada gateway atau faktur otomatis.
7. **Kuota/limit paket** diperiksa di kode saat membuat data; tidak ada batas keras di database.
8. **PWA**: tidak ada mode offline untuk menyimpan absensi. iOS hanya mendukung "Tambah ke Layar Utama"; notifikasi push tidak dipakai.
9. **Versi dependensi tidak diverifikasi online**; jalankan `npm audit` dan kunci lockfile.
10. Nama tenant/slug bersifat publik di URL tertentu bila Anda menambah subdomain; saat ini tidak dipakai.
