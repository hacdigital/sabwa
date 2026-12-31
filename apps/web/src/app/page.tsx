import Link from 'next/link';
import { SiteShell, NavBoxes } from '@/components/site/site-shell';
import { Wrap, SectionHead, FeatureCard, CtaBand, IconTile, Checklist } from '@/components/site/blocks';
import { Reveal } from '@/components/site/reveal';
import { Icon } from '@/components/icons';
import { DashboardMock, AttendanceMock, WaMock, ReportMock } from '@/components/site/mocks';
import { BRAND } from '@/lib/brand';
import { FaqTeaser } from '@/components/site/faq-data';

export const metadata = { title: { absolute: `${BRAND.name} · ${BRAND.full}` }, description: BRAND.tagline };

const STEPS = [
  ['school', 'Daftarkan PIC sekolah', 'Isi formulir singkat. Kami menghubungi PIC untuk menyiapkan akun sekolah.'],
  ['download', 'Masukkan data awal', 'Impor siswa, guru, dan kelas dari file CSV, atau tambahkan manual.'],
  ['cal', 'Guru mulai mengabsen', 'Buka dari ponsel, tandai satu kelas dalam hitungan menit.'],
  ['chat', 'Orang tua terkabar', 'Siswa yang tidak hadir otomatis diberi tahu lewat WhatsApp.'],
] as const;

export default function Beranda() {
  return (
    <SiteShell>
      {/* HERO */}
      <section className="relative overflow-hidden pt-10 sm:pt-16 pb-16 sm:pb-28">
        <div className="absolute inset-0 dots opacity-60" aria-hidden="true" />
        <div className="blob absolute -top-32 -right-24 w-[34rem] h-[34rem] rounded-full bg-brand-tint blur-3xl" aria-hidden="true" />
        <div className="blob absolute top-60 -left-32 w-96 h-96 rounded-full bg-accent-soft blur-3xl" style={{ animationDelay: '-8s' }} aria-hidden="true" />
        <Wrap className="relative">
          <div className="grid lg:grid-cols-[1.1fr_1fr] gap-14 items-center">
            <div>
              <div className="rise inline-flex items-center gap-2 rounded-full bg-surface/85 border border-white shadow-soft pl-2 pr-4 py-1.5 text-sm font-bold text-brand-dark">
                <span className="live-dot" aria-hidden="true" /> {BRAND.full}
              </div>
              <h1 className="rise font-display text-5xl sm:text-7xl font-extrabold tracking-tight leading-[1.02] mt-6" style={{ animationDelay: '80ms' }}>
                Absensi sekolah <span className="hl">rampung cepat</span>, orang tua <span className="hl">tetap terkabar</span>.
              </h1>
              <p className="rise text-lg sm:text-xl text-muted mt-6 max-w-xl leading-relaxed" style={{ animationDelay: '160ms' }}>
                {BRAND.name} membantu guru mengabsen lewat ponsel, merapikan nilai dan laporan, lalu memberi tahu orang tua melalui WhatsApp saat anak tidak hadir. Satu sistem, tanpa tumpukan kertas.
              </p>
              <div className="rise mt-8 max-w-xl" style={{ animationDelay: '240ms' }}><NavBoxes /></div>
              <ul className="rise mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm font-bold" style={{ animationDelay: '320ms' }}>
                {[['shield', 'Data tiap sekolah terpisah'], ['zap', 'Cepat dipakai di ponsel'], ['chat', 'Notifikasi WhatsApp'], ['download', 'Laporan Excel & PDF']].map(([i, t]) => (
                  <li key={t} className="flex items-center gap-2"><span className="w-8 h-8 rounded-xl bg-surface shadow-soft flex items-center justify-center text-brand"><Icon name={i} size={16} /></span>{t}</li>))}
              </ul>
            </div>
            <div className="relative h-[560px] hidden lg:block">
              <div className="absolute left-0 top-6 w-[430px] rise" style={{ animationDelay: '200ms' }}><div className="float"><DashboardMock /></div></div>
              <div className="absolute right-0 bottom-0 rise" style={{ animationDelay: '380ms' }}><div className="float" style={{ animationDelay: '-2s' }}><div className="scale-[.82] origin-bottom-right"><WaMock /></div></div></div>
            </div>
          </div>
        </Wrap>
      </section>

      {/* STRIP */}
      <section className="pb-6">
        <Wrap>
          <Reveal>
            <div className="rounded-[32px] bg-surface/90 border border-white shadow-soft p-6 sm:p-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[['cal', 'Absensi harian & per mapel', 'Empat status, satu ketukan per siswa.'], ['chat', 'Orang tua langsung tahu', 'Pesan WhatsApp otomatis, ada antrean dan percobaan ulang.'], ['award', 'Nilai & rapor', 'Bobot sendiri, nilai akhir terhitung otomatis.'], ['chart', 'Laporan siap cetak', 'Rekap Excel dan PDF untuk kepala sekolah.']].map(([i, t, d]) => (
                <div key={t} className="flex gap-3"><IconTile name={i} size={44} /><div><p className="font-extrabold">{t}</p><p className="text-sm text-muted mt-0.5 leading-snug">{d}</p></div></div>))}
            </div>
          </Reveal>
        </Wrap>
      </section>

      {/* MASALAH → SOLUSI */}
      <section className="py-16 sm:py-24">
        <Wrap>
          <SectionHead title="Dari absen kertas yang berserak, jadi satu alur yang rapi" sub="Banyak sekolah masih mengandalkan buku absen, rekap manual, dan telepon satu per satu ke orang tua. Itu menyita waktu guru." />
          <div className="grid lg:grid-cols-2 gap-6">
            <Reveal><div className="card h-full bg-[#FDF3F2]/80 text-ink dark:bg-[#321F23] dark:border-st-alpa/25 dark:shadow-none">
              <p className="font-display text-xl font-extrabold text-[#8E2620] flex items-center gap-2"><Icon name="alert" size={22} />Sebelum</p>
              <ul className="mt-5 space-y-3.5">{['Buku absen tercecer atau terlambat disetor', 'Rekap bulanan dikerjakan manual, rawan salah hitung', 'Orang tua baru tahu anak bolos setelah berhari-hari', 'Nilai tersebar di banyak berkas, bobot dihitung sendiri-sendiri', 'Kepala sekolah sulit melihat gambaran kehadiran'].map((t) => (
                <li key={t} className="flex gap-3"><span className="w-6 h-6 rounded-full bg-[#F9DCDA] text-[#8E2620] flex items-center justify-center shrink-0 mt-0.5"><Icon name="x" size={14} stroke={3} /></span>{t}</li>))}</ul>
            </div></Reveal>
            <Reveal delay={120}><div className="card h-full bg-brand-soft/90 text-ink dark:border-brand/30 dark:shadow-none">
              <p className="font-display text-xl font-extrabold text-brand-dark flex items-center gap-2"><Icon name="sparkle" size={22} />Bersama {BRAND.name}</p>
              <ul className="mt-5"><Checklist items={['Guru mengabsen dari ponsel, tersimpan langsung', 'Rekap bulanan keluar dalam sekali klik', 'Orang tua dikabari lewat WhatsApp di hari yang sama', 'Nilai disusun per mapel dengan bobot yang diatur sekolah', 'Dasbor menampilkan tren dan kelas yang perlu perhatian']} /></ul>
            </div></Reveal>
          </div>
        </Wrap>
      </section>

      {/* PILAR */}
      <section className="py-16 sm:py-24 bg-surface/50">
        <Wrap>
          <SectionHead title="Semua yang dibutuhkan sekolah, dalam satu tempat" sub="Setiap bagian dirancang agar mudah dipakai guru yang tidak terbiasa dengan aplikasi." />
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <FeatureCard delay={0} icon="cal" title="Absensi cepat" text="Tombol besar, tandai semua hadir lalu ubah yang berbeda. Cocok dipakai satu tangan." href="/tampilan#absensi" />
            <FeatureCard delay={80} tone="amber" icon="chat" title="Notifikasi WhatsApp" text="Pesan otomatis ke orang tua dengan antrean, jam kirim, dan percobaan ulang bila gagal." href="/tampilan#whatsapp" />
            <FeatureCard delay={160} tone="blue" icon="award" title="Nilai & rapor" text="Komponen nilai dengan bobot, nilai akhir dihitung otomatis dan bisa diekspor." href="/tampilan#nilai" />
            <FeatureCard delay={0} tone="violet" icon="chart" title="Laporan & grafik" text="Rekap per kelas, per siswa, dan per guru. Unduh Excel atau PDF, atau cetak langsung." href="/tampilan#laporan" />
            <FeatureCard delay={80} tone="ink" icon="clock" title="Jadwal tanpa bentrok" text="Sistem menolak jadwal yang membuat guru berada di dua kelas pada jam yang sama." href="/tampilan#jadwal" />
            <FeatureCard delay={160} tone="red" icon="shield" title="Data terpisah & aman" text="Setiap sekolah hanya melihat datanya sendiri, dengan hak akses sesuai peran." href="/keunggulan#aman" />
          </div>
        </Wrap>
      </section>

      {/* LANGKAH */}
      <section className="py-16 sm:py-24">
        <Wrap>
          <SectionHead title="Mulai dalam empat langkah" sub="Tidak perlu memasang server atau perangkat khusus. Cukup browser dan koneksi internet." />
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5 relative">
            {STEPS.map(([i, t, d], n) => (
              <Reveal key={t} delay={n * 90}><div className="card h-full relative">
                <span className="absolute -top-4 -left-2 w-10 h-10 rounded-2xl text-white font-display font-extrabold flex items-center justify-center shadow-glow" style={{ background: 'linear-gradient(135deg,#14958F,#0A5F63)' }}>{n + 1}</span>
                <div className="mt-3"><IconTile name={i} tone={n === 3 ? 'amber' : 'teal'} /></div>
                <h3 className="font-display text-lg font-extrabold mt-4">{t}</h3><p className="text-muted text-sm mt-2 leading-relaxed">{d}</p>
              </div></Reveal>))}
          </div>
        </Wrap>
      </section>

      {/* GURU & ABSENSI */}
      <section className="py-16 sm:py-24 bg-surface/50 overflow-hidden">
        <Wrap>
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <Reveal><AttendanceMock /></Reveal>
            <Reveal delay={120}>
              <IconTile name="cal" size={60} />
              <h2 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.08] mt-6">Guru mengabsen dalam hitungan menit</h2>
              <p className="text-muted text-lg mt-4 leading-relaxed">Pilih kelas, tandai semua hadir, lalu ketuk hanya siswa yang berbeda. Hitungan hadir, sakit, izin, dan alpa terus diperbarui di atas layar.</p>
              <div className="mt-6"><Checklist items={['Empat status dengan warna dan tulisan yang jelas', 'Tombol besar, nyaman untuk layar ponsel', 'Indikator jumlah siswa yang sudah terisi', 'Absensi bisa dikoreksi oleh pihak yang berwenang']} /></div>
              <Link href="/tampilan" className="btn-primary mt-8">Lihat semua tampilan<Icon name="chevron" size={18} /></Link>
            </Reveal>
          </div>
        </Wrap>
      </section>

      {/* WA */}
      <section className="py-16 sm:py-24 overflow-hidden">
        <Wrap>
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <Reveal className="lg:order-2"><WaMock /></Reveal>
            <Reveal delay={120} className="lg:order-1">
              <IconTile name="chat" tone="amber" size={60} />
              <h2 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.08] mt-6">Orang tua tahu di hari yang sama</h2>
              <p className="text-muted text-lg mt-4 leading-relaxed">Begitu absensi disimpan, pesan untuk siswa yang tidak hadir masuk ke antrean dan dikirim pada jam yang ditentukan sekolah. Pesan yang gagal dicoba lagi, dan statusnya terlihat.</p>
              <div className="mt-6"><Checklist items={['Pesan tidak dikirim dua kali untuk siswa yang sama', 'Ringkasan harian untuk orang tua dengan banyak anak', 'Riwayat dan status setiap pesan bisa dipantau', 'Nomor pengirim disiapkan bersama tim kami']} /></div>
              <p className="text-sm text-muted mt-5 flex gap-2"><Icon name="alert" size={16} />Pengiriman WhatsApp mengikuti aturan penyedia layanan WhatsApp Business, termasuk persetujuan templat pesan.</p>
            </Reveal>
          </div>
        </Wrap>
      </section>

      {/* GRAFIK */}
      <section className="py-16 sm:py-24 bg-surface/50">
        <Wrap>
          <SectionHead title="Kepala sekolah melihat gambaran utuh" sub="Dasbor dan laporan menyajikan tren kehadiran, kelas yang perlu diperhatikan, dan rekap siap unduh." />
          <div className="grid lg:grid-cols-2 gap-6"><Reveal><DashboardMock /></Reveal><Reveal delay={120}><ReportMock /></Reveal></div>
        </Wrap>
      </section>

      {/* PERAN */}
      <section className="py-16 sm:py-24">
        <Wrap>
          <SectionHead title="Setiap peran melihat yang ia perlukan" />
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <FeatureCard icon="gear" title="Admin sekolah" text="Mengelola data siswa, guru, kelas, jadwal, dan pengaturan." />
            <FeatureCard delay={80} tone="blue" icon="award" title="Kepala sekolah" text="Memantau dasbor, tren, dan laporan seluruh sekolah." />
            <FeatureCard delay={160} tone="amber" icon="pencil" title="Guru" text="Mengabsen kelas yang diampu dan mengisi nilai." />
            <FeatureCard delay={240} tone="violet" icon="chat" title="Orang tua" text="Tidak perlu akun. Menerima kabar kehadiran anak lewat WhatsApp." />
          </div>
        </Wrap>
      </section>

      <FaqTeaser />
      <CtaBand />
    </SiteShell>
  );
}
