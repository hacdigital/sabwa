"use client";
import { BRAND } from '@/lib/brand';
export default function Offline() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6 text-center">
      <div className="max-w-md">
        <h1 className="text-2xl font-extrabold">Anda sedang offline</h1>
        <p className="text-muted mt-2">{BRAND.name} membutuhkan koneksi internet untuk menyimpan absensi dan nilai. Data tidak disimpan di perangkat. Sambungkan kembali, lalu muat ulang halaman.</p>
        <button className="btn-primary mt-6" onClick={() => location.reload()}>Muat ulang</button>
      </div>
    </main>
  );
}
