import { BRAND } from '@/lib/brand';
import { SiteShell } from '@/components/site/site-shell';
import { PageHero, Wrap, SectionHead, FeatureCard, CtaBand, Checklist, IconTile } from '@/components/site/blocks';
import { Reveal } from '@/components/site/reveal';
import { Icon } from '@/components/icons';
import { SetupMock } from '@/components/site/mocks';

export const metadata = { title: 'Keunggulan', description: `Kendala absensi di sekolah dan bagaimana ${BRAND.name} membantu mengatasinya.` };

const PROBLEMS: [string, string, string, string][] = [
  ['doc', 'Absen kertas tercecer', 'Buku hilang, tulisan sulit dibaca, setoran terlambat.', 'Absensi tersimpan langsung dari ponsel guru.'],
  ['clock', 'Rekap makan waktu', 'Akhir bulan guru menghitung kehadiran satu per satu.', 'Rekap otomatis, unduh Excel atau PDF.'],
  ['chat', 'Orang tua telat tahu', 'Anak bolos berhari-hari sebelum sekolah menelepon.', 'Pesan WhatsApp dikirim di hari yang sama.'],
  ['award', 'Nilai tersebar', 'Berkas berbeda tiap guru, bobot dihitung sendiri-sendiri.', 'Komponen dan bobot seragam, nilai akhir otomatis.'],
  ['chart', 'Pimpinan buta data', 'Kepala sekolah sulit melihat tren dan kelas bermasalah.', 'Dasbor dan grafik kehadiran terbaru.'],
  ['users', 'Jadwal bentrok', 'Guru terjadwal di dua kelas pada jam yang sama.', 'Sistem menolak bentrok saat jadwal disusun.'],
];

export default function Keunggulan() {
  return (
    <SiteShell>
      <PageHero icon="award" title="Masalah nyata di sekolah, dijawab satu per satu" sub={`Kami mulai dari kendala yang dialami guru, admin, dan orang tua, lalu merancang ${BRAND.name} agar kendala itu berkurang.`}
        chips={[{ icon: 'alert', label: 'Kendala', href: '#kendala' }, { icon: 'sparkle', label: 'Keunggulan', href: '#unggul' }, { icon: 'users', label: 'Per peran', href: '#peran' }, { icon: 'shield', label: 'Keamanan', href: '#aman' }, { icon: 'eye', label: 'Batasan', href: '#batasan' }]}>
        <SetupMock />
      </PageHero>

      <section id="kendala" className="scroll-mt-28 py-14 sm:py-20">
        <Wrap>
          <SectionHead title="Kendala yang sering terjadi" sub={`Dan bagaimana ${BRAND.name} menjawabnya.`} />
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {PROBLEMS.map(([i, t, p, s], n) => (
              <Reveal key={t} delay={(n % 3) * 80}><div className="card h-full card-hover">
                <IconTile name={i} tone="red" />
                <h3 className="font-display text-xl font-extrabold mt-4">{t}</h3>
                <p className="text-muted mt-2 text-sm leading-relaxed">{p}</p>
                <div className="mt-4 rounded-2xl bg-brand-soft p-3 text-sm font-semibold text-brand-dark flex gap-2"><Icon name="check" size={18} stroke={2.8} /><span>{s}</span></div>
              </div></Reveal>))}
          </div>
        </Wrap>
      </section>

      <section className="py-14 sm:py-20 bg-surface/50">
        <Wrap>
          <SectionHead title="Sebelum dan sesudah" />
          <Reveal><div className="max-w-4xl mx-auto rounded-[28px] overflow-hidden border border-line bg-surface shadow-soft">
            <div className="grid grid-cols-[1fr_1fr_1fr] text-sm font-extrabold bg-[#EEF5F4]"><div className="p-4">Hal</div><div className="p-4 text-[#8E2620]">Cara lama</div><div className="p-4 text-brand-dark">Dengan {BRAND.name}</div></div>
            {[['Mencatat absen', 'Buku / kertas', 'Ponsel, tersimpan langsung'], ['Rekap bulanan', 'Manual', 'Otomatis'], ['Kabar ke orang tua', 'Telepon satu per satu', 'WhatsApp otomatis'], ['Nilai akhir', 'Hitung sendiri', 'Otomatis berbobot'], ['Pantauan pimpinan', 'Menunggu laporan', 'Dasbor langsung']].map(([a, b, c]) => (
              <div key={a} className="grid grid-cols-3 border-t border-line text-sm"><div className="p-4 font-bold">{a}</div><div className="p-4 text-muted">{b}</div><div className="p-4 font-semibold">{c}</div></div>))}
          </div></Reveal>
        </Wrap>
      </section>

      <section id="unggul" className="scroll-mt-28 py-14 sm:py-20">
        <Wrap>
          <SectionHead title={`Keunggulan ${BRAND.name}`} />
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <FeatureCard icon="zap" title="Cepat dipakai" text="Layar absensi dibuat untuk dikerjakan dalam hitungan menit." />
            <FeatureCard delay={80} tone="amber" icon="chat" title="Berbasis WhatsApp" text="Orang tua sudah memakainya setiap hari, tanpa perlu akun atau aplikasi baru." />
            <FeatureCard delay={160} tone="blue" icon="layers" title="Satu sistem" text="Absensi, nilai, jadwal, dan laporan terhubung, bukan berkas terpisah." />
            <FeatureCard delay={0} tone="violet" icon="trend" title="Berbasis data" text="Grafik tren membantu sekolah menemukan kelas yang perlu perhatian." />
            <FeatureCard delay={80} tone="ink" icon="download" title="Mudah pindah data" text="Impor CSV dengan pemeriksaan sebelum data masuk." />
            <FeatureCard delay={160} tone="red" icon="shield" title="Aman dan terpisah" text="Data tiap sekolah terisolasi dan akses dibatasi per peran." />
          </div>
        </Wrap>
      </section>

      <section id="peran" className="scroll-mt-28 py-14 sm:py-20 bg-surface/50">
        <Wrap>
          <SectionHead title="Manfaat bagi tiap peran" />
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
            {[['gear', 'Admin', ['Data terpusat', 'Impor CSV', 'Pantau antrean WA']], ['award', 'Kepala sekolah', ['Dasbor tren', 'Laporan siap unduh', 'Kelas yang perlu perhatian']], ['pencil', 'Guru', ['Absen dari ponsel', 'Nilai berbobot', 'Tanpa rekap manual']], ['chat', 'Orang tua', ['Kabar di hari yang sama', 'Cukup lewat WhatsApp', 'Tanpa akun baru']]].map(([i, t, pts], n) => (
              <Reveal key={t as string} delay={n * 80}><div className="card h-full"><IconTile name={i as string} tone={(['teal', 'blue', 'amber', 'violet'] as const)[n]} /><h3 className="font-display text-xl font-extrabold mt-4 mb-3">{t as string}</h3><Checklist items={pts as string[]} /></div></Reveal>))}
          </div>
        </Wrap>
      </section>

      <section id="aman" className="scroll-mt-28 py-14 sm:py-20">
        <Wrap>
          <SectionHead title="Aman sejak dari rancangan" sub="Data siswa adalah data anak-anak. Kami memperlakukannya demikian." />
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <FeatureCard icon="building" title="Isolasi antar sekolah" text="Pemisahan data ditegakkan di tingkat basis data." />
            <FeatureCard delay={80} tone="blue" icon="user" title="Hak akses per peran" text="Admin, kepala sekolah, dan guru hanya mengakses yang relevan." />
            <FeatureCard delay={160} tone="amber" icon="eyeoff" title="Kata sandi terenkripsi" text="Disimpan sebagai hash, bukan teks biasa." />
            <FeatureCard delay={240} tone="violet" icon="list" title="Jejak audit" text="Tindakan penting tercatat." />
          </div>
        </Wrap>
      </section>

      <section id="batasan" className="scroll-mt-28 py-14 sm:py-20 bg-surface/50">
        <Wrap>
          <SectionHead title="Yang perlu Anda ketahui" sub="Supaya tidak ada kejutan." />
          <div className="max-w-3xl mx-auto grid gap-4">
            {[['Perlu internet', `${BRAND.name} berjalan di browser dan membutuhkan koneksi internet.`], ['Aturan WhatsApp berlaku', 'Pengiriman otomatis lewat WhatsApp Business mengikuti ketentuan penyedia, termasuk persetujuan templat pesan.'], ['Siswa pasif', 'Siswa dicatat oleh guru dan tidak memakai aplikasi sendiri.'], ['Bukan pengganti penilaian guru', 'Nilai akhir dihitung dari data yang diisi guru dan bobot yang ditetapkan sekolah.']].map(([t, d]) => (
              <Reveal key={t}><div className="card flex gap-4 !p-5"><IconTile name="alert" tone="amber" size={44} /><div><p className="font-extrabold">{t}</p><p className="text-muted text-sm mt-1 leading-relaxed">{d}</p></div></div></Reveal>))}
          </div>
        </Wrap>
      </section>
      <CtaBand />
    </SiteShell>
  );
}
