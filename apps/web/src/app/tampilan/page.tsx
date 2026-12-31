import { BRAND } from '@/lib/brand';
import { SiteShell } from '@/components/site/site-shell';
import { PageHero, Wrap, SectionHead, ShowRow, CtaBand, FeatureCard } from '@/components/site/blocks';
import { Reveal } from '@/components/site/reveal';
import { Icon } from '@/components/icons';
import { DashboardMock, AttendanceMock, WaMock, GradeMock, ReportMock, QueueMock, ScheduleMock, ImportMock, SetupMock } from '@/components/site/mocks';

export const metadata = { title: 'Tampilan', description: `Jelajahi isi aplikasi ${BRAND.name}: absensi, nilai, jadwal, WhatsApp, laporan, dan pengaturan.` };

const DAY: [string, string, string, string][] = [
  ['06:30', 'sun', 'Pagi', `Guru membuka ${BRAND.name} di ponsel dan memilih kelas.`],
  ['07:15', 'cal', 'Absensi', 'Tandai semua hadir, ubah siswa yang sakit, izin, atau alpa, lalu simpan.'],
  ['10:00', 'book', 'Per mapel', 'Guru mapel mengabsen kelas yang sedang diajar.'],
  ['15:00', 'chart', 'Pantau', 'Kepala sekolah melihat dasbor kehadiran hari ini.'],
  ['17:00', 'chat', 'WhatsApp', 'Pesan terkirim ke orang tua siswa yang tidak hadir.'],
];

export default function Tampilan() {
  return (
    <SiteShell>
      <PageHero icon="layers" title={`Semua yang ada di dalam ${BRAND.name}`} sub="Berikut isi aplikasi, modul demi modul. Semua tampilan di halaman ini adalah contoh dengan data rekaan, dibuat dari komponen yang sama dengan aplikasinya."
        chips={[{ icon: 'home', label: 'Dasbor', href: '#dasbor' }, { icon: 'cal', label: 'Absensi', href: '#absensi' }, { icon: 'chat', label: 'WhatsApp', href: '#whatsapp' }, { icon: 'award', label: 'Nilai', href: '#nilai' }, { icon: 'clock', label: 'Jadwal', href: '#jadwal' }, { icon: 'chart', label: 'Laporan', href: '#laporan' }, { icon: 'download', label: 'Impor', href: '#impor' }, { icon: 'gear', label: 'Pengaturan', href: '#pengaturan' }]}>
        <div className="float"><DashboardMock /></div>
      </PageHero>

      <section className="pb-6">
        <Wrap>
          <SectionHead title="Peta aplikasi" sub="Delapan modul yang saling terhubung." />
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[['home', 'Dasbor', 'teal'], ['cal', 'Absensi', 'teal'], ['chat', 'Notifikasi WA', 'amber'], ['award', 'Nilai', 'blue'], ['clock', 'Jadwal', 'ink'], ['chart', 'Laporan', 'violet'], ['download', 'Impor data', 'red'], ['gear', 'Pengaturan', 'ink']].map(([i, t, tone], n) => (
              <FeatureCard key={t} delay={n * 50} icon={i} tone={tone as any} title={t} text="" href={`#${['dasbor', 'absensi', 'whatsapp', 'nilai', 'jadwal', 'laporan', 'impor', 'pengaturan'][n]}`} />))}
          </div>
        </Wrap>
      </section>

      <ShowRow id="dasbor" icon="home" title="Dasbor yang langsung bercerita" text="Begitu masuk, kepala sekolah dan admin melihat kehadiran hari ini, tren dua pekan, dan komposisi status, tanpa membuka laporan." points={['Persentase kehadiran hari ini dalam satu lingkaran', 'Grafik tren yang bisa disentuh untuk melihat nilainya', 'Komposisi hadir, sakit, izin, alpa', 'Menyesuaikan peran: guru melihat kelasnya']}><DashboardMock /></ShowRow>
      <ShowRow id="absensi" flip icon="cal" title="Layar absensi untuk guru" text="Dirancang untuk dipakai berdiri di depan kelas dengan satu tangan: tombol besar, warna jelas, dan hitungan yang selalu terlihat." points={['Tombol "tandai semua hadir"', 'Empat status per siswa', 'Penghitung siswa yang sudah terisi', 'Absensi harian dan per mata pelajaran']}><AttendanceMock /></ShowRow>
      <ShowRow id="whatsapp" tone="amber" icon="chat" title="Notifikasi WhatsApp ke orang tua" text="Pesan masuk antrean setelah absensi disimpan, lalu dikirim pada jam yang diatur sekolah. Admin bisa memantau setiap pesan." points={['Status: menunggu, terkirim, gagal', 'Percobaan ulang untuk pesan yang gagal', 'Ringkasan harian untuk orang tua dengan beberapa anak', 'Mengikuti aturan WhatsApp Business (templat pesan)']} flip><div className="grid sm:grid-cols-[auto_1fr] gap-6 items-center"><div className="hidden sm:block scale-90 origin-left"><WaMock /></div><QueueMock /></div></ShowRow>
      <ShowRow id="nilai" tone="blue" icon="award" title="Nilai dan nilai akhir otomatis" text="Sekolah menentukan komponen dan bobotnya. Guru mengisi nilai, nilai akhir terhitung sendiri." points={['Komponen seperti UH, UTS, UAS dengan bobot', 'Nilai akhir dan predikat otomatis', 'Per mata pelajaran dan per kelas', 'Bisa diekspor']}><GradeMock /></ShowRow>
      <ShowRow id="jadwal" tone="ink" icon="clock" flip title="Jadwal yang menjaga dirinya sendiri" text="Saat jadwal disusun, sistem menolak bentrok sehingga guru tidak tercatat berada di dua tempat sekaligus." points={['Jadwal per kelas dan per guru', 'Penolakan otomatis untuk jadwal bentrok', 'Penugasan guru ke mapel dan kelas']}><ScheduleMock /></ShowRow>
      <ShowRow id="laporan" tone="violet" icon="chart" title="Laporan yang siap diserahkan" text="Rekap per kelas, siswa, dan guru. Unduh sebagai Excel atau PDF, atau cetak langsung dari browser." points={['Rekap per periode', 'Persentase kehadiran dengan indikator', 'Excel, PDF, dan cetak']}><ReportMock /></ShowRow>
      <ShowRow id="impor" tone="red" icon="download" flip title="Impor data dari CSV" text="Pindahkan data siswa dan guru dari berkas yang sudah ada. Pemeriksaan dilakukan sebelum data masuk." points={['Satu baris salah membatalkan seluruh impor', 'Pesan galat menyebut nomor baris', 'Nomor WhatsApp orang tua dinormalisasi']}><ImportMock /></ShowRow>
      <ShowRow id="pengaturan" tone="ink" icon="gear" title="Pengaturan dan kesiapan sekolah" text="Daftar periksa membantu admin tahu apa yang masih perlu disiapkan sebelum sekolah benar-benar berjalan." points={['Profil sekolah, tahun ajaran, semester', 'Kelas, mapel, guru, siswa', 'Uji kirim WhatsApp']}><SetupMock /></ShowRow>

      <section className="py-16 sm:py-24 bg-surface/50">
        <Wrap>
          <SectionHead title={`Satu hari bersama ${BRAND.name}`} sub="Contoh alur dari pagi sampai sore." />
          <div className="relative max-w-3xl mx-auto">
            <span className="absolute left-[27px] top-3 bottom-3 w-0.5 bg-gradient-to-b from-brand to-accent" aria-hidden="true" />
            <ol className="space-y-6">{DAY.map(([t, i, h, d], n) => (
              <Reveal key={t} delay={n * 70}><li className="flex gap-5 items-start">
                <span className="w-14 h-14 rounded-2xl text-white flex items-center justify-center shrink-0 shadow-glow relative z-10" style={{ background: 'linear-gradient(135deg,#14958F,#0A5F63)' }}><Icon name={i} size={24} /></span>
                <div className="card flex-1 !p-4"><p className="text-xs font-extrabold text-brand">{t}</p><p className="font-display font-extrabold text-lg">{h}</p><p className="text-muted text-sm mt-1">{d}</p></div>
              </li></Reveal>))}</ol>
          </div>
        </Wrap>
      </section>
      <CtaBand />
    </SiteShell>
  );
}
