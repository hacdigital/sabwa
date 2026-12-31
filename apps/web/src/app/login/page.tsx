'use client';
import { BRAND } from '@/lib/brand';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Icon, Logo } from '@/components/icons';
import { ThemeToggle } from '@/components/theme';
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

  const [role, setRole] = useState(0);
  const ROLES = [
    { k: 'Guru', ic: 'book', t: 'Catat kehadiran mapel & nilai', d: 'Buka dari ponsel di depan kelas. Ketuk “Hadirkan semua”, lalu ubah siswa yang izin, sakit, atau alpa.' },
    { k: 'Wali kelas', ic: 'users', t: 'Absensi harian kelas', d: 'Rekap harian kelas Anda dan pantau siswa yang sering tidak hadir.' },
    { k: 'Kepala sekolah', ic: 'chart', t: 'Pantau seluruh sekolah', d: 'Ringkasan kehadiran dan nilai per kelas tanpa mengubah data.' },
    { k: 'Admin', ic: 'gear', t: 'Kelola data & jadwal', d: 'Atur siswa, guru, hari ajar, kalender libur, dan koreksi absensi.' },
    { k: 'Pengelola', ic: 'shield', t: `Pengelola ${BRAND.name}`, d: 'Mengaktifkan sekolah dan mengelola layanan.' },
  ];
  const R = ROLES[role];

  return (
    <main className="min-h-screen grid lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden lg:flex flex-col overflow-hidden text-white p-10 xl:p-14 gap-8" style={{ background: 'linear-gradient(160deg,#0B5A5F 0%,#0A4F55 40%,#04282C 100%)' }}>
        <div className="absolute inset-0 grid-lines" aria-hidden="true" />
        <div className="blob absolute -top-32 -left-24 w-[420px] h-[420px] rounded-full bg-[#14958F]/45 blur-3xl" aria-hidden="true" />
        <div className="blob absolute bottom-[-140px] right-[-80px] w-[460px] h-[460px] rounded-full bg-accent/25 blur-3xl" style={{ ...v(2) }} aria-hidden="true" />

        <div className="relative flex items-center gap-3 rise" style={{ ...v(0) }}>
          <Logo size={48} /><span className="font-display text-2xl font-extrabold">{BRAND.name}</span>
        </div>

        <div className="relative max-w-xl rise" style={{ ...v(1) }}>
          <h2 className="font-display text-4xl xl:text-5xl font-extrabold leading-[1.08] tracking-tight">
            Absensi rampung <span className="hl">sebelum bel masuk</span> berbunyi.
          </h2>
          <p className="mt-4 text-lg text-[#CFE6E4] max-w-md">Catat kehadiran, kelola nilai, dan kabari orang tua dari satu tempat.</p>
        </div>

        {/* Pilihan peran: tiap peran punya penjelasan sendiri, tersusun rapi tanpa saling menimpa */}
        <div className="relative rise" style={{ ...v(2) }}>
          <div role="tablist" aria-label="Peran" className="flex flex-wrap gap-2 mb-3">
            {ROLES.map((r, i) => (
              <button key={r.k} role="tab" aria-selected={role === i} onClick={() => setRole(i)} className={`px-3.5 min-h-[40px] rounded-xl text-[13px] font-bold transition ${role === i ? 'bg-accent text-accent-ink' : 'glass text-white hover:bg-white/20'}`}>{r.k}</button>
            ))}
          </div>
          <div className="glass rounded-3xl p-5 flex gap-4 items-start min-h-[116px]" key={role}>
            <span className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center text-accent shrink-0"><Icon name={R.ic} size={24} /></span>
            <div><div className="font-display font-extrabold text-xl">{R.t}</div><p className="text-[#D6EAE8] text-[15px] mt-1 leading-relaxed">{R.d}</p></div>
          </div>
        </div>

        <ul className="relative grid xl:grid-cols-3 gap-3 text-[14px] mt-auto rise" style={{ ...v(3) }}>
          {[['zap', 'Semua siswa terisi dalam satu ketukan'], ['send', 'WhatsApp otomatis untuk siswa alpa'], ['shield', 'Data tiap sekolah terpisah']].map(([ic, t]) => (
            <li key={t} className="flex items-start gap-2.5 glass rounded-2xl p-3"><span className="text-accent mt-0.5"><Icon name={ic} size={18} /></span><span>{t}</span></li>
          ))}
        </ul>
      </section>

      {/* Panel kanan: formulir */}
      <section className="relative flex items-center justify-center p-5 sm:p-6 overflow-hidden min-h-screen lg:min-h-0">
        <div className="absolute top-4 right-4 z-10"><ThemeToggle /></div>
        <div className="blob absolute -top-20 -right-24 w-72 h-72 rounded-full bg-brand-tint blur-3xl" aria-hidden="true" />
        <form onSubmit={submit} className="rise relative w-full max-w-sm card !p-8 shadow-lift" aria-labelledby="t" style={{ ...v(1) }}>
          <div className="lg:hidden flex items-center gap-2 mb-6"><Logo size={36} /><span className="font-display text-xl font-extrabold">{BRAND.name}</span></div>
          <h1 id="t" className="font-display text-3xl font-extrabold">Masuk</h1>
          <p className="text-muted mt-1 mb-7">Satu pintu masuk untuk semua peran: guru, wali kelas, kepala sekolah, dan admin. Gunakan akun dari sekolah Anda.</p>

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
