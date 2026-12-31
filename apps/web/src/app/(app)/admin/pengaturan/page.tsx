'use client';
import { useState } from 'react';
import { patch, useApi } from '@/lib/api';
import { Badge, ErrorBox, Field, LoadingBlock, PageHeader, Tabs, useToast } from '@/components/ui';
import { FormDrawer, FormSection } from '@/components/form-drawer';
import { SchoolProfileDrawer } from '@/components/school-drawer';
import { Panel } from '@/components/charts';
import { useAuth } from '@/lib/auth';
import Link from 'next/link';

const days = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const switches = [
  ['notificationsEnabled', 'Aktifkan notifikasi otomatis', 'Hanya untuk siswa alpa dengan nomor terverifikasi dan persetujuan.'],
  ['dailyNotifEnabled', 'Notifikasi absensi harian'],
  ['lessonNotifEnabled', 'Notifikasi absensi mata pelajaran'],
  ['digestMode', 'Gabungkan jadi satu ringkasan harian', 'Satu pesan per siswa per hari.'],
  ['requireVerifiedPhone', 'Wajib nomor terverifikasi'],
];


export default function Pengaturan() {
  const toast = useToast();
  const [tab, setTab] = useState('persiapan');
  const settings = useApi<any>('/school/settings');
  const profile = useApi<any>('/school/profile');
  const onboarding = useApi<any>('/school/onboarding');
  const { me, refresh } = useAuth();
  const canEdit = me?.user.role === 'ADMIN';
  const [editingProfile, setEditingProfile] = useState(false);
  const [s, setS] = useState<any>(null);
  const data = settings.data;
  const p = profile.data;
  const items: any[] = onboarding.data?.items ?? onboarding.data ?? [];
  const done = items.filter((i) => i.done).length;

  async function saveSettings() {
    const keys = ['maxAttempts', 'editWindowHours', 'gradeMin', 'gradeMax', 'absenceAlertPercent'];
    await patch('/school/settings', {
      ...Object.fromEntries(switches.map(([key]) => [key, s[key]])),
      ...Object.fromEntries(keys.map(key => [key, Number(s[key])])),
      sendTime: s.sendTime, teachingDays: s.teachingDays,
    });
    setS(null); toast('Pengaturan tersimpan'); settings.reload(); onboarding.reload();
  }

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

      {tab === 'profil' && !profile.error && (!p ? <LoadingBlock /> : (
        <Panel title="Profil sekolah" icon="school" className="max-w-2xl" action={canEdit &&
          <button className="btn-ghost" onClick={() => setEditingProfile(true)}>Ubah</button>}>
          <dl className="grid gap-4 sm:grid-cols-2">
            {[['Nama sekolah', p.name], ['NPSN', p.npsn], ['Nomor telepon atau WhatsApp', p.phone], ['Alamat', p.address]].map(([label, value]) =>
              <div key={label} className="min-w-0"><dt className="text-sm text-muted">{label}</dt><dd className="font-semibold break-words">{value || '—'}</dd></div>)}
          </dl>
        </Panel>
      ))}
      {canEdit && editingProfile && p && <SchoolProfileDrawer school={p} endpoint="/school/profile"
        onClose={() => setEditingProfile(false)} onSaved={() => { setEditingProfile(false); profile.reload(); onboarding.reload(); refresh(); }} />}

      {tab === 'aturan' && !settings.error && (!data ? <LoadingBlock /> : (
        <Panel title="Aturan dan notifikasi" icon="gear" className="max-w-2xl" action={canEdit &&
          <button className="btn-ghost" onClick={() => setS({ ...data, teachingDays: data.teachingDays ?? [1, 2, 3, 4, 5] })}>Ubah</button>}>
          <dl className="divide-y divide-line text-sm">
            {switches.map(([key, label]) => <div key={key} className="flex justify-between gap-3 py-2.5">
              <dt>{key === 'notificationsEnabled' ? 'Notifikasi otomatis' : label}</dt>
              <dd><Badge tone={data[key] ? 'green' : 'gray'}>{data[key] ? 'Aktif' : 'Nonaktif'}</Badge></dd>
            </div>)}
            {[
              ['Penyedia WhatsApp', data.whatsappProvider], ['Jam kirim', `${data.sendTime} WIB`],
              ['Maks. percobaan kirim', data.maxAttempts],
              ['Hari ajar', (data.teachingDays ?? [1, 2, 3, 4, 5]).map((day: number) => days[day - 1]).join(', ')],
              ['Batas ubah absensi', `${data.editWindowHours} jam`], ['Ambang ketidakhadiran', `${data.absenceAlertPercent}%`],
              ['Rentang nilai', `${data.gradeMin} – ${data.gradeMax}`],
            ].map(([label, value]) => <div key={label} className="flex flex-wrap justify-between gap-x-3 gap-y-1 py-2.5">
              <dt>{label}</dt><dd className="font-semibold">{value}</dd>
            </div>)}
          </dl>
          <p className="text-sm text-muted mt-3">Hari libur dapat diatur di <Link className="text-brand font-bold" href="/admin/akademik">Kalender akademik</Link>.</p>
        </Panel>
      ))}
      {canEdit && s && <FormDrawer title="Ubah aturan dan notifikasi" subtitle={p?.name ?? 'Pengaturan sekolah'}
        onClose={() => setS(null)} onSubmit={saveSettings} submitLabel="Simpan perubahan" disabled={!s.teachingDays.length}>
        <FormSection title="Notifikasi orang tua" icon="bell">
          {switches.map(([key, label, hint]) => (
            <label key={key} className="flex items-start gap-3 text-sm">
              <input type="checkbox" className="w-5 h-5 shrink-0 accent-brand" checked={!!s[key]} onChange={e => setS({ ...s, [key]: e.target.checked })} />
              <span><strong>{label}</strong>{hint && <span className="block text-muted">{hint}</span>}</span>
            </label>
          ))}
          <Field label="Jam kirim (WIB)" hint="Diatur otomatis. Pesan pada hari libur ditunda ke hari ajar berikutnya.">
            <input type="time" className="input" value={s.sendTime ?? '17:00'} disabled />
          </Field>
          <Field label="Maks. percobaan kirim"><input type="number" required min={1} max={10} className="input" value={s.maxAttempts} onChange={e => setS({ ...s, maxAttempts: e.target.value })} /></Field>
        </FormSection>
        <FormSection title="Hari ajar sekolah" icon="cal">
          <p className="text-sm text-muted">Absensi, jadwal, dan pengiriman pesan hanya berlaku pada hari ajar yang dipilih.</p>
          <div className="flex flex-wrap gap-2">{days.map((label, i) => {
            const n = i + 1;
            const selected: number[] = s.teachingDays;
            return <label key={label} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm font-semibold">
              <input type="checkbox" className="w-5 h-5 accent-brand" checked={selected.includes(n)}
                onChange={e => setS({ ...s, teachingDays: e.target.checked ? [...selected, n] : selected.filter(day => day !== n) })} />{label}
            </label>;
          })}</div>
          {!s.teachingDays.length && <p role="alert" className="text-sm text-st-alpa">Pilih minimal satu hari ajar.</p>}
        </FormSection>
        <FormSection title="Aturan akademik" icon="book">
          <Field label="Batas ubah absensi oleh guru (jam)" hint="Isi 0 untuk menonaktifkan perubahan."><input type="number" required min={0} max={720} className="input" value={s.editWindowHours} onChange={e => setS({ ...s, editWindowHours: e.target.value })} /></Field>
          <Field label="Ambang peringatan ketidakhadiran (%)"><input type="number" required min={1} max={100} className="input" value={s.absenceAlertPercent} onChange={e => setS({ ...s, absenceAlertPercent: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nilai minimum"><input type="number" required step="any" className="input" value={s.gradeMin} onChange={e => setS({ ...s, gradeMin: e.target.value })} /></Field>
            <Field label="Nilai maksimum"><input type="number" required step="any" className="input" value={s.gradeMax} onChange={e => setS({ ...s, gradeMax: e.target.value })} /></Field>
          </div>
        </FormSection>
      </FormDrawer>}
    </>
  );
}
