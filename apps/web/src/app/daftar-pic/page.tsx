import { BRAND } from '@/lib/brand';
import { SiteShell } from '@/components/site/site-shell';
import { Wrap, IconTile, Checklist } from '@/components/site/blocks';
import { PicForm } from '@/components/site/pic-form';
import { Icon } from '@/components/icons';

export const metadata = { title: 'Daftar PIC Sekolah', description: `Daftarkan penanggung jawab (PIC) sekolah Anda untuk mencoba ${BRAND.name}.` };

export default function DaftarPic() {
  return (
    <SiteShell>
      <section className="relative overflow-hidden pt-10 sm:pt-14 pb-20">
        <div className="blob absolute -top-24 right-[-6rem] w-[28rem] h-[28rem] rounded-full bg-brand-tint blur-3xl" aria-hidden="true" />
        <Wrap className="relative">
          <div className="grid lg:grid-cols-[1fr_1.5fr] gap-10 items-start">
            <aside className="lg:sticky lg:top-28 space-y-5">
              <div className="rounded-[32px] text-white p-7 relative overflow-hidden shadow-lift" style={{ background: 'linear-gradient(135deg,#0E7C7B,#0A4F55 60%,#06363B)' }}>
                <div className="absolute inset-0 grid-lines opacity-60" aria-hidden="true" />
                <div className="relative">
                  <IconTile name="school" tone="amber" size={56} />
                  <h1 className="font-display text-3xl sm:text-4xl font-extrabold mt-5 leading-tight">Daftar PIC Sekolah</h1>
                  <p className="text-[#CFE6E4] mt-3 leading-relaxed">Isi data sekolah dan penanggung jawab (PIC). Kami akan menghubungi untuk demo dan menyiapkan akun sekolah Anda.</p>
                  <div className="mt-6"><Checklist tone="light" items={['Empat langkah, sekitar 5 menit', 'Gratis dan tidak mengikat', 'Kami hubungi PIC lewat WhatsApp atau email', 'Data hanya dipakai untuk pendaftaran']} /></div>
                </div>
              </div>
              <div className="card">
                <p className="font-extrabold flex items-center gap-2"><Icon name="list" size={18} className="text-brand" />Siapkan data ini sebelum mengisi</p>
                <ul className="mt-3 space-y-2 text-sm text-muted">
                  <li>NPSN sekolah (8 angka)</li><li>Alamat lengkap dan kode pos</li><li>Nomor WhatsApp dan email PIC</li><li>Perkiraan jumlah siswa, guru, dan kelas</li>
                </ul>
              </div>
              <div className="card bg-accent-soft/80">
                <p className="font-extrabold flex items-center gap-2"><Icon name="zap" size={18} />Sudah terdaftar?</p>
                <p className="text-sm text-muted mt-2">Gunakan tombol kuning <b>Masuk Aplikasi {BRAND.name}</b> di bagian atas halaman.</p>
              </div>
            </aside>
            <PicForm />
          </div>
        </Wrap>
      </section>
    </SiteShell>
  );
}
