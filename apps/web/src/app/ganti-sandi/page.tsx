'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { post } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export default function ChangePassword() {
  const { me, refresh, loading } = useAuth();
  const router = useRouter();
  const [cur, setCur] = useState(''); const [n1, setN1] = useState(''); const [n2, setN2] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  if (!loading && !me) { router.replace('/login'); return null; }

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    if (n1 !== n2) return setErr('Konfirmasi kata sandi tidak sama');
    setBusy(true);
    try {
      await post('/auth/change-password', { currentPassword: cur, newPassword: n1 });
      await refresh();
      router.replace(me?.user.role === 'PLATFORM_ADMIN' ? '/platform' : '/dashboard');
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <form onSubmit={submit} className="card !p-8 w-full max-w-sm">
        <h1 className="text-2xl font-extrabold">Ganti kata sandi</h1>
        <p className="text-muted mt-1 mb-6">{me?.user.mustChangePassword ? 'Demi keamanan, ganti kata sandi sementara Anda sebelum melanjutkan.' : 'Gunakan minimal 10 karakter.'}</p>
        <label className="label" htmlFor="c">Kata sandi saat ini</label>
        <input id="c" className="input mb-4" type="password" autoComplete="current-password" required value={cur} onChange={(e) => setCur(e.target.value)} />
        <label className="label" htmlFor="n">Kata sandi baru</label>
        <input id="n" className="input mb-4" type="password" autoComplete="new-password" minLength={10} required value={n1} onChange={(e) => setN1(e.target.value)} />
        <label className="label" htmlFor="n2">Ulangi kata sandi baru</label>
        <input id="n2" className="input mb-4" type="password" autoComplete="new-password" required value={n2} onChange={(e) => setN2(e.target.value)} />
        {err && <p role="alert" className="text-sm text-[#8E2620] bg-[#FDEDEC] rounded-xl p-3 mb-4">{err}</p>}
        <button className="btn-primary w-full" disabled={busy}>Simpan</button>
      </form>
    </main>
  );
}
