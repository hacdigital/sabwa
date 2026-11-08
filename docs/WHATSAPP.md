# WhatsApp (Meta Cloud API)
1. Buat aplikasi Meta Business, nomor WhatsApp, dan token akses permanen (system user).
2. Daftarkan 3 template kategori **Utility** (bahasa `id`) dengan **4 variabel berurutan**: {{1}} nama siswa, {{2}} tanggal (DD-MM-YYYY), {{3}} keterangan (mapel/kelas atau "kehadiran harian"), {{4}} nama sekolah. Satu template untuk harian, satu untuk mapel, satu untuk ringkasan. Isi nama template ke `WA_TEMPLATE_DAILY/LESSON/DIGEST` setelah disetujui.
3. Webhook: URL `https://DOMAIN/api/webhooks/whatsapp`, token verifikasi = `WA_VERIFY_TOKEN`; `WA_APP_SECRET` dipakai memverifikasi tanda tangan.
4. Uji dengan menu **Notifikasi → Uji kirim**, lalu aktifkan notifikasi di **Pengaturan**.
5. `WA_PROVIDER=mock` hanya untuk development; API menolak start di produksi bila mock.
Persetujuan orang tua: tandai kontak "terverifikasi & setuju WA" hanya setelah sekolah mendapat persetujuan yang sah.
