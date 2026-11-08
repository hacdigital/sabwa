# Keputusan desain
- **PostgreSQL sebagai antrean** (SKIP LOCKED), bukan Redis: lebih sedikit komponen dan atomik dengan penyimpanan absensi.
- **RLS + role terpisah** daripada hanya filter `where tenantId` di kode: satu query yang lupa filter tidak membocorkan data.
- **Semua siswa wajib diisi** sebelum absensi disimpan; "belum diisi" tidak pernah dianggap alpa.
- **Pesan hanya untuk ALPA**; sakit/izin tidak memicu pesan. Hanya ke nomor terverifikasi + persetujuan.
- **Koreksi admin wajib alasan**, tercatat di tabel revisi; guru dibatasi jendela waktu ubah (pengaturan sekolah).
- **Impor CSV all-or-nothing**: satu baris salah membatalkan semuanya dan menampilkan daftar kesalahan.
- **Pembayaran manual** (tanpa gateway): dicatat dan ditandai lunas oleh pengelola platform.
- **Harga/kuota paket tidak ditebak**: seed berharga 0; atur sendiri.
