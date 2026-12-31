'use client';
import { BRAND } from '@/lib/brand';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Icon } from '../icons';
import { Wrap, SectionHead } from './blocks';
import { Reveal } from './reveal';

export interface QA { cat: string; q: string; a: string }
export const CATS = ['Umum', 'Absensi', 'WhatsApp', 'Data & keamanan', 'Pendaftaran'] as const;

export const FAQS: QA[] = [
  { cat: 'Umum', q: `Apa itu ${BRAND.name}?`, a: `${BRAND.name} (${BRAND.full}) adalah aplikasi web untuk sekolah: absensi siswa, nilai, jadwal, laporan, dan pemberitahuan otomatis kepada orang tua melalui WhatsApp.` },
  { cat: 'Umum', q: `Siapa yang memakai ${BRAND.name} di sekolah?`, a: 'Admin sekolah mengelola data, kepala sekolah memantau dasbor dan laporan, guru mengabsen dan mengisi nilai. Orang tua tidak memerlukan akun, mereka menerima pesan WhatsApp.' },
  { cat: 'Umum', q: 'Apakah perlu memasang aplikasi atau server?', a: `Tidak. ${BRAND.name} dibuka lewat browser di ponsel atau komputer. Yang diperlukan hanya koneksi internet.` },
  { cat: 'Umum', q: 'Apakah siswa ikut memakai aplikasi?', a: 'Tidak. Siswa bersifat pasif: mereka dicatat oleh guru dan tidak mengabsen sendiri.' },
  { cat: 'Umum', q: 'Bisa dipakai di ponsel?', a: 'Bisa. Tampilan dirancang mengutamakan ponsel, terutama layar absensi yang dipakai guru.' },
  { cat: 'Absensi', q: 'Status apa saja yang tersedia?', a: 'Hadir, sakit, izin, dan alpa. Setiap status memakai warna dan tulisan agar tidak membingungkan.' },
  { cat: 'Absensi', q: 'Bisakah absensi dikoreksi setelah disimpan?', a: 'Bisa oleh pihak yang berwenang. Perubahan tercatat dalam jejak audit.' },
  { cat: 'Absensi', q: 'Apakah ada absensi per mata pelajaran?', a: 'Ada. Selain absensi harian, guru dapat mengabsen per mata pelajaran sesuai jadwal yang diampu.' },
  { cat: 'Absensi', q: 'Bagaimana jika jadwal guru bentrok?', a: 'Sistem menolak jadwal yang membuat seorang guru berada di dua kelas pada jam yang sama.' },
  { cat: 'Absensi', q: 'Apakah laporan bisa diunduh?', a: 'Bisa. Rekap tersedia dalam Excel dan PDF, dan dapat dicetak.' },
  { cat: 'Absensi', q: 'Bagaimana memasukkan data siswa yang banyak?', a: 'Gunakan impor CSV. Jika ada satu baris yang salah, seluruh impor dibatalkan dan Anda diberi tahu baris mana yang perlu diperbaiki, sehingga data tidak masuk setengah-setengah.' },
  { cat: 'WhatsApp', q: 'Kapan pesan WhatsApp dikirim?', a: 'Setelah absensi disimpan, pesan masuk antrean dan dikirim pada jam yang ditetapkan sekolah.' },
  { cat: 'WhatsApp', q: 'Bagaimana jika pesan gagal terkirim?', a: 'Sistem mencoba mengirim ulang beberapa kali. Status setiap pesan, termasuk yang gagal, dapat dilihat dan dicoba lagi oleh admin.' },
  { cat: 'WhatsApp', q: 'Apakah orang tua bisa menerima pesan dobel?', a: 'Tidak untuk kejadian yang sama. Sistem menahan pesan duplikat. Untuk orang tua dengan beberapa anak, tersedia ringkasan harian.' },
  { cat: 'WhatsApp', q: 'Apakah ada syarat dari WhatsApp?', a: 'Ya. Pengiriman otomatis memakai WhatsApp Business dan mengikuti aturan penyedia layanan, misalnya templat pesan yang perlu disetujui. Tim kami membantu menyiapkannya bersama sekolah.' },
  { cat: 'WhatsApp', q: 'Apakah orang tua harus mendaftar?', a: 'Tidak. Cukup nomor WhatsApp orang tua tercatat pada data siswa.' },
  { cat: 'Data & keamanan', q: 'Apakah data sekolah saya tercampur dengan sekolah lain?', a: 'Tidak. Setiap sekolah memiliki ruang data sendiri, dan pemisahan ini ditegakkan di tingkat basis data.' },
  { cat: 'Data & keamanan', q: 'Siapa yang bisa melihat data siswa?', a: 'Hanya pengguna sekolah itu sendiri sesuai perannya. Hak akses dibatasi per peran.' },
  { cat: 'Data & keamanan', q: 'Apakah ada catatan perubahan?', a: 'Ada. Tindakan penting dicatat dalam jejak audit.' },
  { cat: 'Data & keamanan', q: 'Bagaimana dengan kata sandi?', a: 'Kata sandi disimpan dalam bentuk terenkripsi satu arah (hash), dan sesi masuk memakai cookie yang diamankan.' },
  { cat: 'Pendaftaran', q: 'Apa itu PIC sekolah?', a: 'PIC (person in charge) adalah penanggung jawab dari pihak sekolah yang kami hubungi untuk menyiapkan akun dan data awal.' },
  { cat: 'Pendaftaran', q: 'Apakah mendaftar sebagai PIC mengikat sekolah?', a: 'Pendaftaran PIC adalah permintaan awal agar kami menghubungi Anda. Syarat dan ketentuan layanan akan dijelaskan oleh tim kami saat dihubungi.' },
  { cat: 'Pendaftaran', q: 'Setelah mendaftar, apa yang terjadi?', a: 'Data Anda kami tinjau, lalu PIC dihubungi lewat WhatsApp atau email untuk demo dan penyiapan akun.' },
  { cat: 'Pendaftaran', q: 'Sekolah saya sudah terdaftar, bagaimana masuk?', a: `Gunakan tombol kuning "Masuk Aplikasi ${BRAND.name}" lalu masuk dengan akun yang diberikan sekolah Anda.` },
  { cat: 'Pendaftaran', q: 'Saya lupa kode pendaftaran.', a: 'Hubungi kami melalui kontak yang diberikan saat Anda dihubungi, sebutkan nama sekolah dan email PIC.' },
];

function Item({ qa, open, onToggle, id }: { qa: QA; open: boolean; onToggle: () => void; id: string }) {
  return (
    <div className={`rounded-2xl border transition ${open ? 'bg-surface border-brand shadow-soft' : 'bg-surface/80 border-line'}`}>
      <button type="button" className="w-full flex items-center gap-3 text-left px-5 py-4 min-h-[56px]" aria-expanded={open} aria-controls={id} onClick={onToggle}>
        <span className="font-bold flex-1">{qa.q}</span>
        <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-transform ${open ? 'rotate-45 bg-brand text-white' : 'bg-brand-tint text-brand-dark'}`}><Icon name="plus" size={16} stroke={2.6} /></span>
      </button>
      {open && <div id={id} className="px-5 pb-5 text-muted leading-relaxed">{qa.a}</div>}
    </div>
  );
}

export function FaqList() {
  const [cat, setCat] = useState<string>('Semua');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<number | null>(0);
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return FAQS.filter((x) => (cat === 'Semua' || x.cat === cat) && (!t || (x.q + ' ' + x.a).toLowerCase().includes(t)));
  }, [cat, q]);
  return (
    <div>
      <div className="relative max-w-xl mx-auto">
        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted"><Icon name="search" size={20} /></span>
        <input className="input pl-12" type="search" placeholder="Cari pertanyaan…" value={q} onChange={(e) => { setQ(e.target.value); setOpen(null); }} aria-label="Cari pertanyaan" />
      </div>
      <div className="flex flex-wrap gap-2 justify-center mt-5">
        {['Semua', ...CATS].map((c) => (
          <button key={c} type="button" onClick={() => { setCat(c); setOpen(null); }} aria-pressed={cat === c}
            className={`min-h-[44px] px-4 rounded-2xl text-sm font-bold border-[1.5px] transition ${cat === c ? 'bg-brand-dark text-white border-brand-dark' : 'bg-surface border-[#B9CFCC] hover:border-brand'}`}>{c}</button>))}
      </div>
      <div className="mt-8 max-w-3xl mx-auto space-y-3">
        {rows.length === 0 && <p className="text-center text-muted py-10">Tidak ada pertanyaan yang cocok. Coba kata lain, atau tanyakan langsung saat PIC sekolah Anda dihubungi.</p>}
        {rows.map((x, i) => <Item key={x.q} id={`faq-${i}`} qa={x} open={open === i} onToggle={() => setOpen(open === i ? null : i)} />)}
      </div>
    </div>
  );
}

export function FaqTeaser() {
  const [open, setOpen] = useState<number | null>(0);
  const pick = FAQS.filter((x) => [`Apa itu ${BRAND.name}?`, `Siapa yang memakai ${BRAND.name} di sekolah?`, 'Apakah siswa ikut memakai aplikasi?', 'Apakah ada syarat dari WhatsApp?', 'Apakah data sekolah saya tercampur dengan sekolah lain?'].includes(x.q));
  return (
    <section className="py-16 sm:py-24 bg-surface/50">
      <Wrap>
        <SectionHead title="Pertanyaan yang sering diajukan" />
        <Reveal><div className="max-w-3xl mx-auto space-y-3">{pick.map((x, i) => <Item key={x.q} id={`t-${i}`} qa={x} open={open === i} onToggle={() => setOpen(open === i ? null : i)} />)}</div>
          <div className="text-center mt-8"><Link href="/faq" className="btn-ghost">Lihat semua FAQ<Icon name="chevron" size={18} /></Link></div></Reveal>
      </Wrap>
    </section>
  );
}
