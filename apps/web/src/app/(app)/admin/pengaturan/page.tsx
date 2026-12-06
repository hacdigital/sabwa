'use client';
import { useEffect, useState } from 'react';
import { patch, useApi } from '@/lib/api';
import { Badge, ErrorBox, Field, LoadingBlock, PageHeader, Tabs, useToast } from '@/components/ui';
import Link from 'next/link';

export default function Pengaturan() {
  const toast = useToast();
  const [tab, setTab] = useState('persiapan');
  const settings = useApi<any>('/school/settings');
  const profile = useApi<any>('/school/profile');
  const onboarding = useApi<any>('/school/onboarding');
  const [s, setS] = useState<any>({}); const [p, setP] = useState<any>({});
  useEffect(() => { if (settings.data) setS(settings.data); }, [settings.data]);
  useEffect(() => { if (profile.data) setP(profile.data); }, [profile.data]);
  const items: any[] = onboarding.data?.items ?? onboarding.data ?? [];
  const done = items.filter((i) => i.done).length;

  const saveSettings = async () => {
    try {
      const keys = ['notificationsEnabled', 'dailyNotifEnabled', 'lessonNotifEnabled', 'digestMode', 'sendTime', 'requireVerifiedPhone', 'maxAttempts', 'editWindowHours', 'gradeMin', 'gradeMax', 'absenceAlertPercent'];
      const days = (s.teachingDays ?? [1, 2, 3, 4, 5]) as number[];
      await patch('/school/settings', { ...Object.fromEntries(keys.map((k) => [k, ['sendTime'].includes(k) || typeof s[k] === 'boolean' ? s[k] : Number(s[k])])), teachingDays: days });
      toast('Pengaturan tersimpan'); settings.reload(); onboarding.reload();
    } catch (e: any) { toast(e.message, 'error'); }
  };
  const saveProfile = async () => {
    try { await patch('/school/profile', { name: p.name, npsn: p.npsn ?? '', address: p.address ?? '', phone: p.phone ?? '' }); toast('Profil tersimpan'); onboarding.reload(); }
    catch (e: any) { toast(e.message, 'error'); }
  };
  const Toggle = ({ k, label, hint }: { k: string; label: string; hint?: string }) => (
    <label className="flex items-start gap-3 py-2"><input type="checkbox" className="w-6 h-6 mt-0.5" checked={!!s[k]} onChange={(e) => setS({ ...s, [k]: e.target.checked })} /><span><span className="font-bold block">{label}</span>{hint && <span className="text-sm text-muted">{hint}</span>}</span></label>
  );
  return (
    <>
      <PageHeader title="Pengaturan sekolah" />
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'persiapan', label: 'Daftar persiapan' }, { key: 'profil', label: 'Profil sekolah' }, { key: 'aturan', label: 'Aturan & notifikasi' }]} />
      {(settings.error || profile.error) && <ErrorBox message={settings.error ?? profile.error ?? ''} onRetry={() => { settings.reload(); profile.reload(); }} />}

      {tab === 'persiapan' && (onboarding.loading ? <LoadingBlock /> : (
        <section className="card max-w-2xl"><h2 className="font-extrabold text-lg">Kesiapan sekolah: {done} dari {items.length}</h2>
          <div className="h-3 rounded-full bg-[#E3ECEA] my-3"><div className="h-3 rounded-full bg-brand" style={{ width: `${items.length ? (done / items.length) * 100 : 0}%` }} /></div>
          <ul className="divide-y divide-line">{items.map((i) => <li key={i.key} className="py-3 flex items-center justify-between gap-3"><div><div className="font-semibold">{i.label}</div><div className="text-sm text-muted">{i.detail}</div></div>{i.done ? <Badge tone="green">Selesai</Badge> : <Badge tone="amber">Belum</Badge>}</li>)}</ul>
          <p className="text-sm text-muted mt-4">Notifikasi otomatis baru bisa diaktifkan setelah nomor orang tua terverifikasi dan uji kirim berhasil. Lihat <Link className="text-brand font-bold" href="/admin/notifikasi">menu Notifikasi</Link>.</p></section>))}

      {tab === 'profil' && (
        <section className="card max-w-xl space-y-4">
          <Field label="Nama sekolah"><input className="input" value={p.name ?? ''} onChange={(e) => setP({ ...p, name: e.target.value })} /></Field>
          <Field label="NPSN"><input className="input" value={p.npsn ?? ''} onChange={(e) => setP({ ...p, npsn: e.target.value })} /></Field>
          <Field label="Alamat"><textarea className="input min-h-[90px]" value={p.address ?? ''} onChange={(e) => setP({ ...p, address: e.target.value })} /></Field>
          <Field label="Telepon"><input className="input" value={p.phone ?? ''} onChange={(e) => setP({ ...p, phone: e.target.value })} /></Field>
          <div className="text-right"><button className="btn-primary" onClick={saveProfile}>Simpan profil</button></div>
        </section>
      )}

      {tab === 'aturan' && settings.data && (
        <div className="space-y-6 max-w-2xl">
          <section className="card"><h2 className="font-extrabold text-lg mb-1">Notifikasi orang tua</h2>
            <p className="text-sm text-muted mb-2">Penyedia WhatsApp: <Badge>{settings.data.whatsappProvider}</Badge></p>
            <Toggle k="notificationsEnabled" label="Aktifkan notifikasi otomatis" hint="Hanya untuk siswa alpa dengan nomor terverifikasi dan persetujuan." />
            <Toggle k="dailyNotifEnabled" label="Notifikasi absensi harian" />
            <Toggle k="lessonNotifEnabled" label="Notifikasi absensi mata pelajaran" />
            <Toggle k="digestMode" label="Gabungkan jadi satu ringkasan harian" hint="Satu pesan per siswa per hari, bukan satu per mapel." />
            <Toggle k="requireVerifiedPhone" label="Wajib nomor terverifikasi" />
            <p className="text-sm text-muted bg-brand-soft rounded-xl p-3 mt-2">Jam kirim dan kalimat pesan saat ini diatur otomatis oleh sistem (pukul {s.sendTime ?? '17:00'} WIB). Pesan tidak dikirim pada hari libur: akhir pekan dan tanggal di kalender libur ditunda ke hari ajar berikutnya.</p>
            <div className="grid sm:grid-cols-2 gap-4 mt-3"><Field label="Jam kirim (WIB)" hint="Diatur otomatis"><input type="time" className="input" value={s.sendTime ?? ''} disabled /></Field>
              <Field label="Maks. percobaan kirim"><input type="number" min={1} max={10} className="input" value={s.maxAttempts ?? ''} onChange={(e) => setS({ ...s, maxAttempts: e.target.value })} /></Field></div></section>
          <section className="card"><h2 className="font-extrabold text-lg mb-1">Hari ajar sekolah</h2>
            <p className="text-sm text-muted mb-3">Pada hari yang tidak dicentang (misalnya Sabtu dan Minggu) tidak ada absensi, tidak ada jadwal pelajaran, dan tidak ada pesan ke orang tua. Libur nasional diatur di <Link className="text-brand font-bold" href="/admin/akademik">Data akademik → Kalender</Link>.</p>
            <div className="flex flex-wrap gap-2">{[[1, 'Senin'], [2, 'Selasa'], [3, 'Rabu'], [4, 'Kamis'], [5, 'Jumat'], [6, 'Sabtu'], [7, 'Minggu']].map(([n, l]) => {
              const cur: number[] = s.teachingDays ?? [1, 2, 3, 4, 5]; const on = cur.includes(n as number);
              return <button key={n} type="button" aria-pressed={on} onClick={() => setS({ ...s, teachingDays: on ? cur.filter((x) => x !== n) : [...cur, n as number] })}
                className={`min-h-[46px] px-4 rounded-xl font-bold border-[1.5px] ${on ? 'bg-brand-dark text-white border-brand-dark' : 'bg-surface text-muted border-[var(--field-border)]'}`}>{l}</button>;
            })}</div>
            {(s.teachingDays ?? []).length === 0 && <p className="text-sm text-[#8E2620] mt-2">Pilih minimal satu hari ajar.</p>}</section>
          <section className="card"><h2 className="font-extrabold text-lg mb-3">Aturan akademik</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Batas ubah absensi oleh guru (jam)" hint="0 = tidak boleh diubah"><input type="number" min={0} max={720} className="input" value={s.editWindowHours ?? ''} onChange={(e) => setS({ ...s, editWindowHours: e.target.value })} /></Field>
              <Field label="Ambang peringatan ketidakhadiran (%)"><input type="number" min={1} max={100} className="input" value={s.absenceAlertPercent ?? ''} onChange={(e) => setS({ ...s, absenceAlertPercent: e.target.value })} /></Field>
              <Field label="Nilai minimum"><input type="number" className="input" value={s.gradeMin ?? ''} onChange={(e) => setS({ ...s, gradeMin: e.target.value })} /></Field>
              <Field label="Nilai maksimum"><input type="number" className="input" value={s.gradeMax ?? ''} onChange={(e) => setS({ ...s, gradeMax: e.target.value })} /></Field></div></section>
          <div className="text-right"><button className="btn-primary" onClick={saveSettings}>Simpan pengaturan</button></div>
        </div>
      )}
    </>
  );
}
