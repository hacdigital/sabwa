'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Icon, Logo } from '@/components/icons';
import { Ring, Meter, CountUp } from '@/components/charts';
import { v } from '@/lib/format';

export default function LoginPage() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      const { user: r } = await post<{ user: { role: string; mustChangePassword: boolean } }>('/auth/login', { email, password });
      await refresh();
      router.replace(r.mustChangePassword ? '/ganti-sandi' : r.role === 'PLATFORM_ADMIN' ? '/platform' : '/dashboard');
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <main className="min-h-screen grid lg:grid-cols-[1.15fr_1fr]">
      {/* Panel kiri: ruang kelas pagi hari, bergerak pelan */}
      <section className="relative hidden lg:flex flex-col justify-between overflow-hidden text-white p-12 xl:p-16" style={{ background: 'linear-gradient(160deg,#0B5A5F 0%,#0A4F55 40%,#04282C 100%)' }}>
        <div className="absolute inset-0 grid-lines" aria-hidden="true" />
        <div className="blob absolute -top-32 -left-24 w-[420px] h-[420px] rounded-full bg-[#14958F]/45 blur-3xl" aria-hidden="true" />
        <div className="blob absolute bottom-[-140px] right-[-80px] w-[460px] h-[460px] rounded-full bg-accent/25 blur-3xl" style={{ ...v(2) }} aria-hidden="true" />

        <div className="relative flex items-center gap-3 rise" style={{ ...v(0) }}>
          <Logo size={48} /><span className="font-display text-2xl font-extrabold">SABWA</span>
        </div>

        <div className="relative max-w-xl">
          <h2 className="font-display text-5xl xl:text-6xl font-extrabold leading-[1.05] tracking-tight rise" style={{ ...v(1) }}>
            Absensi rampung <span className="hl">sebelum bel masuk</span> berbunyi.
          </h2>
          <p className="mt-6 text-lg text-[#CFE6E4] max-w-md rise" style={{ ...v(2) }}>Catat kehadiran, kelola nilai, dan kabari orang tua dari satu tempat. Bisa dibuka dari ponsel guru di depan kelas.</p>
          <ul className="mt-8 grid gap-3 text-[15px] rise" style={{ ...v(3) }}>
            {[['zap', 'Semua siswa terisi dalam satu ketukan'], ['send', 'Pesan WhatsApp otomatis untuk siswa alpa'], ['shield', 'Data tiap sekolah terpisah dan terlindungi']].map(([ic, t]) => (
              <li key={t} className="flex items-center gap-3"><span className="w-9 h-9 rounded-xl glass flex items-center justify-center text-accent"><Icon name={ic} size={18} /></span>{t}</li>
            ))}
          </ul>
        </div>

        {/* Kartu melayang: potongan antarmuka asli */}
        <div className="absolute right-10 xl:right-16 top-28 w-56 float2 hidden xl:block" aria-hidden="true">
          <div className="glass rounded-3xl p-4">
            <div className="flex items-center gap-3">
              <Ring percent={96} size={74} stroke={9}><span className="text-sm font-extrabold"><CountUp value={96} suffix="%" /></span></Ring>
              <div><div className="text-xs text-[#CFE6E4]">Kehadiran hari ini</div><div className="font-display font-extrabold text-lg leading-tight">Kelas 8B</div></div>
            </div>
          </div>
        </div>
        <div className="absolute right-6 xl:right-24 bottom-40 w-64 float hidden xl:block" style={{ ...v(1) }} aria-hidden="true">
          <div className="rounded-3xl bg-white text-ink p-4 shadow-lift">
            <div className="flex items-center gap-2 text-xs font-bold text-brand-dark mb-2"><span className="w-6 h-6 rounded-full bg-[#25D366] text-white flex items-center justify-center"><Icon name="chat" size={13} /></span>Pesan ke orang tua</div>
            <p className="text-[13px] leading-snug text-muted">Ananda Rizky tercatat tidak hadir tanpa keterangan hari ini.</p>
            <div className="mt-2 text-[11px] font-bold text-brand flex items-center gap-1"><Icon name="check" size={13} />Terkirim 17.00</div>
          </div>
        </div>
        <div className="absolute left-[44%] bottom-20 w-52 float2 hidden xl:block" style={{ ...v(2) }} aria-hidden="true">
          <div className="glass rounded-3xl p-4 space-y-3">
            <Meter percent={88} label="Matematika" value="88" color="#F5A524" />
            <Meter percent={74} label="IPA" value="74" color="#7BE0D6" />
          </div>
        </div>

        <p className="relative text-sm text-[#9FCBC8]">Untuk sekolah dasar, menengah, dan kejuruan di seluruh Indonesia.</p>
      </section>

      {/* Panel kanan: formulir */}
      <section className="relative flex items-center justify-center p-6 overflow-hidden">
        <div className="blob absolute -top-20 -right-24 w-72 h-72 rounded-full bg-brand-tint blur-3xl" aria-hidden="true" />
        <form onSubmit={submit} className="rise relative w-full max-w-sm card !p-8 shadow-lift" aria-labelledby="t" style={{ ...v(1) }}>
          <div className="lg:hidden flex items-center gap-2 mb-6"><Logo size={36} /><span className="font-display text-xl font-extrabold">SABWA</span></div>
          <h1 id="t" className="font-display text-3xl font-extrabold">Masuk</h1>
          <p className="text-muted mt-1 mb-7">Gunakan akun yang diberikan sekolah Anda.</p>

          <label className="label" htmlFor="email">Email</label>
          <div className="relative mb-4">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted"><Icon name="user" size={18} /></span>
            <input id="email" className="input !pl-11" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@sekolah.sch.id" />
          </div>

          <label className="label" htmlFor="pw">Kata sandi</label>
          <div className="relative mb-4">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted"><Icon name="shield" size={18} /></span>
            <input id="pw" className="input !pl-11 !pr-12" type={show ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl text-muted hover:bg-canvas flex items-center justify-center"><Icon name={show ? 'eyeoff' : 'eye'} size={19} /></button>
          </div>

          {err && <p role="alert" className="pop text-sm text-[#8E2620] bg-[#FDEDEC] rounded-xl p-3 mb-4 flex gap-2"><Icon name="alert" size={18} />{err}</p>}
          <button className="btn-primary w-full !min-h-[52px] text-base" disabled={busy}>{busy ? 'Memproses…' : 'Masuk'}</button>
          <p className="text-xs text-muted mt-5 text-center">Lupa kata sandi? Hubungi admin sekolah untuk mengatur ulang.</p>
        </form>
      </section>
    </main>
  );
}
