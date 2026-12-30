'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { ApiError, api, del, patch, post, useApi } from '@/lib/api';
import { Badge, Confirm, ErrorBox, Field, LoadingBlock, Modal, PageHeader, SecretDialog, Tabs, useToast } from '@/components/ui';
import { Panel } from '@/components/charts';
import { Icon } from '@/components/icons';
import { SchoolActions, ServiceMeter, Stat, StateBadge, rp, type State } from '@/components/platform/parts';
import { fmtDateTime, fmtDay } from '@/lib/format';
import { StudentsTab } from '@/components/platform/students-tab';
import { WaPanel } from '@/components/platform/wa-panel';

const ROLE: Record<string, string> = { ADMIN: 'Admin', KEPSEK: 'Kepala sekolah', GURU: 'Guru' };
const KIND: Record<string, string> = { AKTIVASI: 'Aktivasi', PERPANJANGAN: 'Perpanjangan', AKTIVASI_ULANG: 'Aktivasi ulang' };

export default function SchoolDetail() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const d = useApi<any>(`/platform/tenants/${id}`);
  const [tab, setTab] = useState('ringkas');
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [edit, setEdit] = useState<any>(null);       // form akun (baru/ubah)
  const [pw, setPw] = useState<any>(null);           // dialog kata sandi
  const [rm, setRm] = useState<any>(null);           // hapus akun
  const [prof, setProf] = useState<any>(null);       // ubah profil sekolah
  const [secret, setSecret] = useState<{ label: string; value: string }[] | null>(null);
  const [busy, setBusy] = useState(false);

  const users = useMemo(() => (d.data?.users ?? []).filter((u: any) => (!role || u.role === role) && (!q || (u.fullName + ' ' + u.email).toLowerCase().includes(q.toLowerCase()))), [d.data, role, q]);
  if (d.loading && !d.data) return <LoadingBlock />;
  if (d.error || !d.data) return <ErrorBox message={d.error ?? 'Gagal memuat'} onRetry={d.reload} />;
  const s = d.data;
  const state = s.state as State;

  const guard = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try { const r = await fn(); if (ok) toast(ok); d.reload(); return r; }
    catch (e) { toast(e instanceof ApiError ? e.message : 'Gagal menyimpan', 'error'); return undefined; }
    finally { setBusy(false); }
  };

  const enter = async () => { setBusy(true); try { await post(`/auth/support/${id}`); location.href = '/dashboard'; } catch (e) { toast(e instanceof ApiError ? e.message : 'Gagal', 'error'); setBusy(false); } };

  const saveUser = async () => {
    const f = edit;
    const r: any = await guard(() => f.id
      ? patch(`/platform/users/${f.id}`, { fullName: f.fullName, email: f.email, isActive: f.isActive, ...(f.role === 'GURU' ? { nip: f.nip ?? '' } : {}) })
      : post(`/platform/tenants/${id}/users`, { fullName: f.fullName, email: f.email, role: f.role, nip: f.nip || undefined, password: f.password || undefined }), f.id ? 'Akun diperbarui' : undefined);
    if (r === undefined) return;
    setEdit(null);
    if (!f.id) { toast('Akun dibuat'); if (!f.password) setSecret([{ label: 'Email', value: r.email }, { label: 'Kata sandi sementara', value: r.password }]); }
  };

  const savePw = async () => {
    const r: any = await guard(() => post(`/platform/users/${pw.id}/password`, { password: pw.password || undefined }), pw.password ? 'Kata sandi diganti' : undefined);
    if (r === undefined) return;
    setPw(null);
    if (!pw.password) setSecret([{ label: 'Email', value: r.email }, { label: 'Kata sandi baru', value: r.password }]);
  };

  return (
    <>
      <Link href="/platform/sekolah" className="inline-flex items-center gap-1.5 text-sm font-bold text-brand mb-3"><Icon name="back" size={16} />Semua sekolah</Link>
      <PageHeader title={s.name} subtitle={`${s.slug}${s.npsn ? ` · NPSN ${s.npsn}` : ''}${s.address ? ` · ${s.address}` : ''}`}
        actions={<><button className="btn-accent" disabled={busy} onClick={enter}><Icon name="gear" size={18} />Kelola data sekolah</button>
          <a className="btn-ghost" href={`/api/platform/tenants/${id}/report`}><Icon name="download" size={18} />Unduh laporan lengkap</a></>} />

      {/* Kartu masa layanan */}
      <section className="card mb-6 !p-0 overflow-hidden">
        <div className="p-5 sm:p-6 grid lg:grid-cols-[1.2fr_1fr] gap-6 items-center" style={{ background: 'linear-gradient(135deg, rgb(var(--brand-soft)), rgb(var(--surface)))' }}>
          <div>
            <div className="flex items-center gap-3 flex-wrap"><StateBadge state={state} /><span className="text-sm text-muted">{s.isActive ? 'Semua akun sekolah bisa masuk' : 'Semua akun sekolah tidak bisa masuk'}</span></div>
            <div className="mt-4"><ServiceMeter row={s} /></div>
            <dl className="grid grid-cols-3 gap-3 mt-4 text-sm">
              <div><dt className="text-muted text-xs font-semibold">Mulai</dt><dd className="font-bold">{fmtDay(s.serviceStart)}</dd></div>
              <div><dt className="text-muted text-xs font-semibold">Berakhir</dt><dd className="font-bold">{fmtDay(s.serviceEnd)}</dd></div>
              <div><dt className="text-muted text-xs font-semibold">Diperpanjang</dt><dd className="font-bold">{s.renewals}×</dd></div>
            </dl>
          </div>
          <div>
            <p className="text-sm text-muted mb-3">{state === 'MENUNGGU_AKTIVASI' ? 'Hubungi PIC, tunggu pembayaran, lalu aktifkan. Hitungan 6 bulan dimulai saat tombol ditekan.' : state === 'PERLU_KONFIRMASI' || state === 'JATUH_TEMPO' ? 'Sudah lewat jatuh tempo. Sistem tidak menonaktifkan sendiri; pilih salah satu.' : 'Tindakan masa layanan:'}</p>
            <SchoolActions row={{ id, name: s.name, state, serviceEnd: s.serviceEnd, waStatus: s.wa?.status }} onChanged={d.reload} big />
            {state === 'AKTIF' && <p className="text-xs text-muted mt-3">Sekolah aktif. Anda tetap bisa memperpanjang lebih awal atau menonaktifkan.</p>}
          </div>
        </div>
      </section>

      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'ringkas', label: 'Ringkasan' }, { key: 'akun', label: `Akun (${s.users.length})` }, { key: 'siswa', label: 'Siswa' }, { key: 'wa', label: 'WhatsApp' }, { key: 'riwayat', label: 'Riwayat layanan' }]} />

      {tab === 'ringkas' && (
        <div className="grid lg:grid-cols-3 gap-6">
          <Panel title="Isi sekolah" icon="layers" className="lg:col-span-2">
            <div className="grid sm:grid-cols-2 gap-3">
              <Stat icon="users" label="Siswa aktif" value={s.usage.students} />
              <Stat icon="user" label="Guru" value={s.usage.teachers} />
              <Stat icon="school" label="Kelas" value={s.usage.classes} />
              <Stat icon="shield" label="Akun pengguna" value={s.usage.users} />
            </div>
            {s.plan && <p className="text-sm text-muted mt-4">Paket <b>{s.plan.name}</b>: maks. {s.plan.maxStudents} siswa dan {s.plan.maxUsers} pengguna. Super admin tidak dibatasi saat membuat akun, tetapi guru/siswa yang dibuat sekolah mengikuti batas ini.</p>}
          </Panel>
          <Panel title="Profil sekolah" icon="building" action={<button className="btn-ghost !min-h-[38px] !px-3 !text-sm" onClick={() => setProf({ name: s.name, npsn: s.npsn ?? '', phone: s.phone ?? '', address: s.address ?? '' })}><Icon name="pencil" size={16} />Ubah</button>}>
            <dl className="space-y-2.5 text-sm">
              {[['Nama', s.name], ['NPSN', s.npsn], ['Telepon', s.phone], ['Alamat', s.address], ['Zona waktu', s.timezone], ['Dibuat', fmtDateTime(s.createdAt)]].map(([k, v]) => <div key={k as string}><dt className="text-xs text-muted font-semibold">{k}</dt><dd className="font-semibold">{(v as string) || '-'}</dd></div>)}
            </dl>
          </Panel>
          <Panel title="PIC sekolah" subtitle="Dari formulir pendaftaran" icon="user" className="lg:col-span-3">
            {s.registration ? (
              <div className="grid sm:grid-cols-4 gap-4 text-sm">
                <div><div className="text-xs text-muted font-semibold">Nama</div><div className="font-bold">{s.registration.picName}</div><div className="text-muted">{String(s.registration.picPosition).replace(/_/g, ' ').toLowerCase()}</div></div>
                <div><div className="text-xs text-muted font-semibold">WhatsApp</div><a className="font-bold text-brand" target="_blank" rel="noreferrer" href={`https://wa.me/${String(s.registration.picWhatsapp).replace(/\D/g, '')}`}>{s.registration.picWhatsapp}</a></div>
                <div><div className="text-xs text-muted font-semibold">Email</div><div className="font-bold break-all">{s.registration.picEmail}</div></div>
                <div><div className="text-xs text-muted font-semibold">Kode pendaftaran</div><div className="font-bold">{s.registration.refCode}</div></div>
              </div>
            ) : <p className="text-muted text-sm">Sekolah ini dibuat langsung, bukan dari formulir pendaftaran PIC.</p>}
          </Panel>
        </div>
      )}

      {tab === 'akun' && (
        <Panel title="Akun pengguna" subtitle="Admin, kepala sekolah, dan guru. Kata sandi lama tidak bisa dilihat (disimpan terenkripsi), tetapi Anda bisa menggantinya kapan saja." icon="shield"
          action={<button className="btn-primary !min-h-[42px]" onClick={() => setEdit({ role: 'GURU', isActive: true })}><Icon name="plus" size={17} />Tambah akun</button>}>
          <div className="flex flex-wrap gap-3 mb-4">
            <div className="relative flex-1 min-w-[200px]"><span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted"><Icon name="search" size={18} /></span><input className="input pl-11" type="search" placeholder="Cari nama atau email…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari akun" /></div>
            <div className="flex gap-2 flex-wrap">{[['', 'Semua'], ['ADMIN', 'Admin'], ['KEPSEK', 'Kepsek'], ['GURU', 'Guru']].map(([k, l]) => <button key={k || 'a'} onClick={() => setRole(k)} aria-pressed={role === k} className={`min-h-[44px] px-3.5 rounded-2xl text-sm font-bold border-[1.5px] ${role === k ? 'bg-brand-dark text-white border-brand-dark' : 'bg-surface border-[var(--field-border)]'}`}>{l}</button>)}</div>
          </div>
          <ul className="divide-y divide-line">
            {users.length === 0 && <li className="py-8 text-center text-muted">Tidak ada akun.</li>}
            {users.map((u: any) => (
              <li key={u.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-bold flex items-center gap-2 flex-wrap">{u.fullName}<Badge tone={u.role === 'ADMIN' ? 'blue' : u.role === 'KEPSEK' ? 'amber' : 'green'}>{ROLE[u.role]}</Badge>{!u.isActive && <Badge tone="gray">Nonaktif</Badge>}{u.mustChangePassword && <Badge tone="amber">Wajib ganti sandi</Badge>}</div>
                  <div className="text-sm text-muted break-all">{u.email}{u.teacher?.nip ? ` · NIP ${u.teacher.nip}` : ''}</div>
                  <div className="text-xs text-muted">Masuk terakhir: {u.lastLoginAt ? fmtDateTime(u.lastLoginAt) : 'belum pernah'}</div>
                </div>
                <div className="flex gap-2 flex-wrap">
                  <button className="btn-ghost !min-h-[40px] !px-3 !text-sm" onClick={() => setEdit({ id: u.id, role: u.role, fullName: u.fullName, email: u.email, isActive: u.isActive, nip: u.teacher?.nip ?? '' })}><Icon name="pencil" size={16} />Ubah</button>
                  <button className="btn-ghost !min-h-[40px] !px-3 !text-sm" onClick={() => setPw({ id: u.id, name: u.fullName, password: '' })}><Icon name="shield" size={16} />Kata sandi</button>
                  <button className="btn-ghost !min-h-[40px] !px-3 !text-sm !text-st-alpa" onClick={() => setRm(u)}><Icon name="x" size={16} />Hapus</button>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {tab === 'siswa' && <StudentsTab tenantId={id} />}
      {tab === 'wa' && s.wa && <WaPanel tenantId={id} wa={s.wa} schoolPhone={s.phone} onChanged={d.reload} />}

      {tab === 'riwayat' && (
        <Panel title="Riwayat masa layanan" subtitle="Setiap aktivasi dan perpanjangan 6 bulan" icon="clock">
          {s.periods.length === 0 ? <p className="text-muted py-6 text-center">Belum pernah diaktifkan.</p> : (
            <ol className="relative border-l-2 border-brand-tint ml-3 space-y-5">
              {s.periods.map((p: any, i: number) => (
                <li key={i} className="pl-6 relative"><span className="absolute -left-[9px] top-1.5 w-4 h-4 rounded-full bg-brand ring-4 ring-surface" />
                  <div className="font-bold">{KIND[p.kind] ?? p.kind} <span className="font-medium text-muted">· {fmtDay(p.startsAt)} s.d. {fmtDay(p.endsAt)}</span></div>
                  <div className="text-sm text-muted">{p.amountIdr != null ? `Dibayar ${rp(p.amountIdr)}` : 'Nominal tidak dicatat'}{p.note ? ` · ${p.note}` : ''}</div></li>
              ))}
            </ol>
          )}
        </Panel>
      )}

      {/* Modal akun */}
      <Modal open={!!edit} title={edit?.id ? 'Ubah akun' : 'Tambah akun'} onClose={() => setEdit(null)}>
        {edit && <div className="space-y-4">
          {!edit.id && <Field label="Peran"><select className="input" value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value })}><option value="ADMIN">Admin sekolah</option><option value="KEPSEK">Kepala sekolah</option><option value="GURU">Guru</option></select></Field>}
          <Field label="Nama lengkap"><input className="input" value={edit.fullName ?? ''} onChange={(e) => setEdit({ ...edit, fullName: e.target.value })} /></Field>
          <Field label="Email (untuk masuk)"><input className="input" type="email" value={edit.email ?? ''} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></Field>
          {edit.role === 'GURU' && <Field label="NIP (opsional)"><input className="input" value={edit.nip ?? ''} onChange={(e) => setEdit({ ...edit, nip: e.target.value })} /></Field>}
          {!edit.id && <Field label="Kata sandi" hint="Kosongkan agar dibuatkan sementara (pengguna wajib menggantinya saat masuk). Minimal 10 karakter, huruf dan angka."><input className="input" type="text" autoComplete="off" value={edit.password ?? ''} onChange={(e) => setEdit({ ...edit, password: e.target.value })} /></Field>}
          {edit.id && <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" className="w-5 h-5 accent-[#0E7C7B]" checked={edit.isActive} onChange={(e) => setEdit({ ...edit, isActive: e.target.checked })} /><span className="font-semibold">Akun aktif (bisa masuk)</span></label>}
          <div className="text-right"><button className="btn-primary" disabled={busy || !edit.fullName || !edit.email} onClick={saveUser}>{busy ? 'Menyimpan…' : 'Simpan'}</button></div>
        </div>}
      </Modal>

      <Modal open={!!pw} title={`Kata sandi · ${pw?.name ?? ''}`} onClose={() => setPw(null)}>
        {pw && <div className="space-y-4">
          <p className="text-sm text-muted">Kata sandi yang sekarang tidak bisa dilihat. Pilih: biarkan kosong untuk membuat kata sandi sementara otomatis, atau ketik kata sandi baru sendiri.</p>
          <Field label="Kata sandi baru" hint="Kosong = buat otomatis (pengguna wajib menggantinya)."><input className="input" type="text" autoComplete="off" value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} /></Field>
          <div className="text-right"><button className="btn-primary" disabled={busy} onClick={savePw}>{busy ? 'Menyimpan…' : pw.password ? 'Ganti kata sandi' : 'Buat kata sandi sementara'}</button></div>
        </div>}
      </Modal>

      <Confirm open={!!rm} danger title="Hapus akun?" confirmLabel="Ya, hapus" text={`${rm?.fullName ?? ''} (${rm?.email ?? ''}) tidak akan bisa masuk lagi. Riwayat absensi dan nilai tetap tersimpan.`} onClose={() => setRm(null)}
        onConfirm={async () => { await guard(() => del(`/platform/users/${rm.id}`), 'Akun dihapus'); setRm(null); }} />

      <Modal open={!!prof} title="Ubah profil sekolah" onClose={() => setProf(null)}>
        {prof && <div className="space-y-4">
          {[['name', 'Nama sekolah'], ['npsn', 'NPSN'], ['phone', 'Telepon'], ['address', 'Alamat']].map(([k, l]) => <Field key={k} label={l}><input className="input" value={prof[k]} onChange={(e) => setProf({ ...prof, [k]: e.target.value })} /></Field>)}
          <div className="text-right"><button className="btn-primary" disabled={busy || prof.name.trim().length < 3} onClick={async () => { const r = await guard(() => patch(`/platform/tenants/${id}`, prof), 'Profil diperbarui'); if (r !== undefined) setProf(null); }}>Simpan</button></div>
        </div>}
      </Modal>

      <SecretDialog open={!!secret} title="Catat kata sandi" rows={secret ?? []} onClose={() => setSecret(null)} />
    </>
  );
}
