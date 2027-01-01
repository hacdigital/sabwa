'use client';
import { FormDrawer, FormSection } from '@/components/form-drawer';
import { SortableTable } from '@/components/sortable-table';
import { useState } from 'react';
import { del, post, useApi } from '@/lib/api';
import { Badge, Confirm, ErrorBox, Field, LoadingBlock, PageHeader, Tabs, useToast } from '@/components/ui';
import { fmtDate } from '@/lib/format';

type Kind = 'year' | 'semester' | 'class' | 'subject' | 'calendar' | 'range';

const panels: Record<Kind, [string, string, string, string]> = {
  year: ['Tambah tahun ajaran', 'Tentukan periode belajar sekolah.', 'Periode tahun ajaran', 'cal'],
  semester: ['Tambah semester', 'Pilih tahun ajaran dan tanggal semester.', 'Periode semester', 'cal'],
  class: ['Tambah kelas', 'Kelas akan masuk ke tahun ajaran aktif.', 'Identitas kelas', 'school'],
  subject: ['Tambah mata pelajaran', 'Gunakan kode yang unik di sekolah ini.', 'Identitas mata pelajaran', 'book'],
  calendar: ['Tambah hari libur', 'Tandai satu tanggal di kalender sekolah.', 'Kalender akademik', 'cal'],
  range: ['Tambah libur beberapa hari', 'Tentukan hari pertama dan terakhir libur.', 'Kalender akademik', 'cal'],
};

export default function Akademik() {
  const toast = useToast();
  const [tab, setTab] = useState('tahun');
  const years = useApi<any[]>('/academic/years');
  const sems = useApi<any[]>('/academic/semesters');
  const classes = useApi<any[]>('/academic/classes');
  const subjects = useApi<any[]>('/academic/subjects');
  const cal = useApi<any[]>('/academic/calendar');
  const [modal, setModal] = useState<Kind | null>(null);
  const [f, setF] = useState<any>({});
  const [confirm, setConfirm] = useState<{ text: string; run: () => Promise<any> } | null>(null);
  const reloadAll = () => { years.reload(); sems.reload(); classes.reload(); subjects.reload(); cal.reload(); };
  const open = (k: Kind, init: any = {}) => { setF(init); setModal(k); };

  async function submit() {
    if (modal === 'year') await post('/academic/years', { name: f.name, startDate: f.startDate, endDate: f.endDate });
    if (modal === 'semester') await post('/academic/semesters', { name: f.name, startDate: f.startDate, endDate: f.endDate, academicYearId: f.academicYearId });
    if (modal === 'class') await post('/academic/classes', { name: f.name, gradeLevel: Number(f.gradeLevel) });
    if (modal === 'subject') await post('/academic/subjects', { code: f.code, name: f.name });
    if (modal === 'calendar') await post('/academic/calendar', { date: f.date, name: f.name, isHoliday: f.isHoliday !== false });
    if (modal === 'range') await post('/academic/calendar/range', { from: f.from, to: f.to, name: f.name });
    setModal(null); reloadAll(); toast('Tersimpan');
  }
  const act = (text: string, run: () => Promise<any>) => setConfirm({ text, run });
  const dates = (
    <div className="grid sm:grid-cols-2 gap-3">
      <Field label="Mulai"><input type="date" className="input" value={f.startDate ?? ''} onChange={(e) => setF({ ...f, startDate: e.target.value })} /></Field>
      <Field label="Selesai"><input type="date" className="input" value={f.endDate ?? ''} onChange={(e) => setF({ ...f, endDate: e.target.value })} /></Field>
    </div>
  );

  const [title, subtitle, group, icon] = panels[modal ?? 'year'];
  const incomplete = !f.name?.trim() || ((modal === 'year' || modal === 'semester') && (!f.startDate || !f.endDate))
    || (modal === 'semester' && !f.academicYearId) || (modal === 'class' && !f.gradeLevel)
    || (modal === 'subject' && !f.code?.trim()) || (modal === 'calendar' && !f.date)
    || (modal === 'range' && (!f.from || !f.to));
  const err = years.error || sems.error || classes.error || subjects.error || cal.error;
  return (
    <>
      <PageHeader title="Data akademik" subtitle="Tahun ajaran, semester, kelas, mata pelajaran, dan kalender libur." />
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'tahun', label: 'Tahun & semester' }, { key: 'kelas', label: 'Kelas' }, { key: 'mapel', label: 'Mata pelajaran' }, { key: 'kalender', label: 'Kalender' }]} />
      {err && <ErrorBox message={err} onRetry={reloadAll} />}
      {years.loading && <LoadingBlock />}

      {tab === 'tahun' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <section className="card">
            <div className="flex justify-between items-center mb-3"><h2 className="font-extrabold text-lg">Tahun ajaran</h2><button className="btn-primary !min-h-[44px]" onClick={() => open('year')}>Tambah</button></div>
            <ul className="space-y-2">{years.data?.map((y) => (
              <li key={y.id} className="flex items-center justify-between gap-3 border border-line rounded-2xl p-3">
                <div><div className="font-bold">{y.name} {y.isActive && <Badge tone="green">Aktif</Badge>}</div><div className="text-sm text-muted">{fmtDate(y.startDate)} – {fmtDate(y.endDate)}</div></div>
                {!y.isActive && <button className="btn-ghost !min-h-[40px]" onClick={() => act(`Jadikan ${y.name} tahun ajaran aktif?`, () => post(`/academic/years/${y.id}/activate`))}>Aktifkan</button>}
              </li>))}</ul>
          </section>
          <section className="card">
            <div className="flex justify-between items-center mb-3"><h2 className="font-extrabold text-lg">Semester</h2><button className="btn-primary !min-h-[44px]" onClick={() => open('semester', { academicYearId: years.data?.find((y) => y.isActive)?.id ?? '' })}>Tambah</button></div>
            <ul className="space-y-2">{sems.data?.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 border border-line rounded-2xl p-3">
                <div><div className="font-bold">{s.name} {s.isActive && <Badge tone="green">Aktif</Badge>}</div><div className="text-sm text-muted">{fmtDate(s.startDate)} – {fmtDate(s.endDate)}</div></div>
                {!s.isActive && <button className="btn-ghost !min-h-[40px]" onClick={() => act(`Jadikan ${s.name} semester aktif?`, () => post(`/academic/semesters/${s.id}/activate`))}>Aktifkan</button>}
              </li>))}</ul>
          </section>
        </div>
      )}

      {tab === 'kelas' && (
        <section className="card">
          <div className="flex justify-between items-center mb-3"><h2 className="font-extrabold text-lg">Kelas</h2><button className="btn-primary !min-h-[44px]" onClick={() => open('class', { gradeLevel: 7 })}>Tambah kelas</button></div>
          <SortableTable rows={classes.data ?? []} actions columns={[
            { key: 'name', label: 'Nama' },
            { key: 'gradeLevel', label: 'Tingkat' }
          ]}>
            {(c) => <tr key={c.id}><td className="td font-semibold">{c.name}</td><td className="td">{c.gradeLevel}</td><td className="td text-right"><button className="text-[#8E2620] font-bold" onClick={() => act(`Hapus kelas ${c.name}? Hanya bisa bila belum ada siswa, jadwal, atau absensi.`, () => del(`/academic/classes/${c.id}`))}>Hapus</button></td></tr>}
          </SortableTable>
        </section>
      )}

      {tab === 'mapel' && (
        <section className="card">
          <div className="flex justify-between items-center mb-3"><h2 className="font-extrabold text-lg">Mata pelajaran</h2><button className="btn-primary !min-h-[44px]" onClick={() => open('subject')}>Tambah mapel</button></div>
          <SortableTable rows={subjects.data ?? []} actions columns={[
            { key: 'code', label: 'Kode' },
            { key: 'name', label: 'Nama' }
          ]}>
            {(s) => <tr key={s.id}><td className="td">{s.code}</td><td className="td font-semibold">{s.name}</td><td className="td text-right"><button className="text-[#8E2620] font-bold" onClick={() => act(`Hapus mapel ${s.name}?`, () => del(`/academic/subjects/${s.id}`))}>Hapus</button></td></tr>}
          </SortableTable>
        </section>
      )}

      {tab === 'kalender' && (
        <section className="card">
          <div className="flex flex-wrap gap-3 justify-between items-center mb-3"><h2 className="font-extrabold text-lg">Kalender akademik</h2><div className="flex flex-wrap gap-2"><button className="btn-ghost !min-h-[44px]" onClick={() => open('range', { name: '' })}>Libur beberapa hari</button><button className="btn-ghost !min-h-[44px]" onClick={() => act(`Tambahkan libur nasional tetap tahun ${new Date().getFullYear()} (1 Jan, 1 Mei, 1 Jun, 17 Agu, 25 Des)? Libur yang tanggalnya berubah tiap tahun (Idulfitri, Idul Adha, dll.) tetap Anda tambahkan sendiri.`, () => post('/academic/calendar/national', { year: new Date().getFullYear() }))}>Libur nasional {new Date().getFullYear()}</button><button className="btn-primary !min-h-[44px]" onClick={() => open('calendar', { isHoliday: true })}>Tambah hari libur</button></div></div>
          <p className="text-sm text-muted mb-3">Pada hari libur, absensi tidak dapat diisi dan tidak ada pesan terkirim ke orang tua (ditunda ke hari ajar berikutnya). Sabtu/Minggu diatur di Pengaturan → Hari ajar.</p>
          <SortableTable rows={cal.data ?? []} actions columns={[
            { key: 'date', label: 'Tanggal' },
            { key: 'name', label: 'Keterangan' }
          ]}>
            {(c) => <tr key={c.id}><td className="td">{fmtDate(c.date)}</td><td className="td font-semibold">{c.name} {c.isHoliday && <Badge tone="amber">Libur</Badge>}</td><td className="td text-right"><button className="text-[#8E2620] font-bold" onClick={() => act('Hapus entri kalender ini?', () => del(`/academic/calendar/${c.id}`))}>Hapus</button></td></tr>}
          </SortableTable>
        </section>
      )}

      {modal && <FormDrawer title={title} subtitle={subtitle} onClose={() => setModal(null)} onSubmit={submit} disabled={incomplete}>
        <FormSection title={group} icon={icon}>
          {modal === 'subject' && <Field label="Kode"><input className="input" value={f.code ?? ''} onChange={(e) => setF({ ...f, code: e.target.value })} placeholder="MTK" /></Field>}
          {modal === 'range' ? (
            <>
              <div className="grid sm:grid-cols-2 gap-3"><Field label="Dari"><input type="date" className="input" value={f.from ?? ''} onChange={(e) => setF({ ...f, from: e.target.value })} /></Field><Field label="Sampai"><input type="date" className="input" value={f.to ?? ''} onChange={(e) => setF({ ...f, to: e.target.value })} /></Field></div>
              <Field label="Keterangan"><input className="input" value={f.name ?? ''} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Libur semester / Idulfitri" /></Field>
            </>
          ) : modal === 'calendar' ? (
            <>
              <Field label="Tanggal"><input type="date" className="input" value={f.date ?? ''} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
              <Field label="Keterangan"><input className="input" value={f.name ?? ''} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            </>
          ) : (
            <Field label="Nama"><input className="input" value={f.name ?? ''} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={modal === 'year' ? '2026/2027' : modal === 'semester' ? 'Ganjil 2026/2027' : modal === 'class' ? '8A' : ''} /></Field>
          )}
          {modal === 'class' && <Field label="Tingkat"><input type="number" min={1} max={13} className="input" value={f.gradeLevel ?? ''} onChange={(e) => setF({ ...f, gradeLevel: e.target.value })} /></Field>}
          {modal === 'semester' && <Field label="Tahun ajaran"><select className="input" value={f.academicYearId ?? ''} onChange={(e) => setF({ ...f, academicYearId: e.target.value })}><option value="">Pilih tahun ajaran</option>{years.data?.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}</select></Field>}
          {(modal === 'year' || modal === 'semester') && dates}
        </FormSection>
      </FormDrawer>}
      <Confirm open={!!confirm} title="Konfirmasi" text={confirm?.text ?? ''} onClose={() => setConfirm(null)}
        onConfirm={async () => { await confirm?.run(); setConfirm(null); reloadAll(); toast('Berhasil'); }} />
    </>
  );
}
