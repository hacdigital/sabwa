# Mengganti nama aplikasi

Ubah `APP_NAME` sekali di file `.env` dalam folder utama proyek. Di komputer ini lokasinya `/home/ghiff/Documents/sabwa/.env`. Di Dolphin, tekan **Ctrl+H** untuk menampilkan file tersembunyi.

```dotenv
APP_NAME="Nama Baru"
```

Nama ini muncul di situs, login, menu aplikasi, judul tab, identitas aplikasi yang dipasang di ponsel, pesan layanan, serta ekspor Excel dan PDF berikutnya. Gunakan nama singkat agar muat di layar ponsel.

Bila ingin mengganti keterangan panjang di beranda dan FAQ, aktifkan baris `APP_FULL_NAME` dengan menghapus tanda `#` di depannya. Contoh pengisian kedua baris ini bisa dilihat di bawah.

```dotenv
APP_NAME="Ruang Kelas"
APP_FULL_NAME="Sistem Kehadiran dan Penilaian Sekolah"
```

Jika hanya `APP_NAME` yang diubah, keterangan panjang otomatis menjadi “Absensi dan penilaian sekolah”. Untuk kembali ke tampilan awal, pakai `APP_NAME=SABWA` dan awali baris `APP_FULL_NAME` dengan `#`.

## Menjalankan ulang di komputer

1. Simpan `.env`. Hentikan proses lokal yang sedang berjalan dengan **Ctrl+C** di terminal masing-masing.
2. Buka tiga terminal di folder proyek. Jalankan satu perintah per terminal.

   ```bash
   npm run dev:api
   npm run dev:worker
   npm run dev:web
   ```

3. Buka `http://localhost:3000` dan muat ulang dengan **Ctrl+Shift+R**. Periksa nama di halaman masuk dan di laporan baru. Jika aplikasi yang sudah dipasang di ponsel masih menampilkan nama lama, buka situsnya lagi agar browser memperbarui identitas aplikasi.

## Jika memakai Docker Compose

Sesudah menyimpan `.env`, jalankan `docker compose up -d --build api worker web` dari folder utama proyek. Web membaca nama saat proses build.

## Jika situs sudah online

- Pasang `APP_NAME` dengan nilai yang sama di pengaturan lingkungan web Vercel, API Railway, dan worker Railway. Jika memakai `APP_FULL_NAME`, atur juga di web.
- Lakukan deployment ulang API, worker, dan web. Perubahan lokal di `.env` hanya berlaku di komputer sendiri.
- Jangan mengunggah file `.env` ke GitHub atau menyalin seluruh isinya ke web karena file ini juga menyimpan rahasia akses.

Nama domain, nama folder proyek, logo, nama sekolah, nama pengguna yang sudah tersimpan (termasuk nama tampilan Super Admin), dan laporan yang sudah diunduh tetap seperti semula.
