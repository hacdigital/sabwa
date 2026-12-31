import { BRAND } from '@/lib/brand';
import { SiteShell } from '@/components/site/site-shell';
import { PageHero, Wrap, CtaBand, FeatureCard } from '@/components/site/blocks';
import { FaqList } from '@/components/site/faq-data';

export const metadata = { title: 'FAQ', description: `Jawaban atas pertanyaan umum tentang ${BRAND.name}.` };

export default function Faq() {
  return (
    <SiteShell>
      <PageHero icon="chat" title="Pertanyaan yang sering diajukan" sub="Temukan jawaban seputar aplikasi, absensi, WhatsApp, keamanan data, dan pendaftaran. Belum ketemu? Tanyakan langsung saat kami menghubungi PIC sekolah Anda."
        chips={[{ icon: 'book', label: 'Umum' }, { icon: 'cal', label: 'Absensi' }, { icon: 'chat', label: 'WhatsApp' }, { icon: 'shield', label: 'Keamanan' }, { icon: 'school', label: 'Pendaftaran' }]} />
      <section className="pb-16 sm:pb-24"><Wrap><FaqList /></Wrap></section>
      <section className="pb-8">
        <Wrap>
          <div className="grid sm:grid-cols-3 gap-5">
            <FeatureCard icon="layers" title="Lihat isi aplikasi" text="Telusuri setiap modul beserta contoh tampilannya." href="/tampilan" />
            <FeatureCard delay={80} tone="amber" icon="award" title={`Kenapa ${BRAND.name}`} text="Masalah umum di sekolah dan cara kami membantu." href="/keunggulan" />
            <FeatureCard delay={160} tone="blue" icon="school" title="Daftarkan PIC" text="Isi formulir dan kami hubungi Anda." href="/daftar-pic" />
          </div>
        </Wrap>
      </section>
      <CtaBand />
    </SiteShell>
  );
}
