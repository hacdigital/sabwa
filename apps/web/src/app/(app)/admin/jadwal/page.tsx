'use client';
import { FormDrawer, FormSection } from '@/components/form-drawer';
import { SortableTable } from '@/components/sortable-table';
import { useState } from 'react';
import { del, post, useApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { DAYS } from '@/lib/format';
import { Badge, Confirm, ErrorBox, Field, LoadingBlock, PageHeader, Select, Tabs, useToast, Empty } from '@/components/ui';

export default function AdminJadwal() {
  const toast = useToast();
  const { me } = useAuth();
  const isAdmin = me?.user.role === 'ADMIN';
  const [tab, setTab] = useState('jadwal');
  const [classId, setClassId] = useState('');
  const classes = useApi<any[]>('/academic/classes');
  const teachers = useApi<any[]>('/teachers');
  const subjects = useApi<any[]>('/academic/subjects');
  const assignments = useApi<any[]>('/assignments');
  const schedules = useApi<any[]>(`/schedules${classId ? `?classId=${classId}` : ''}`);
  const [modal, setModal] = useState<null | 'asg' | 'sch'>(null);
  const [f, setF] = useState<any>({});
  const [confirm, setConfirm] = useState<{ text: string; run: () => Promise<any> } | null>(null);
  const reload = () => { assignments.reload(); schedules.reload(); };

  async function submit() {
    if (modal === 'asg') await post('/assignments', { teacherId: f.teacherId, classId: f.classId, subjectId: f.subjectId });
    else await post('/schedules', { assignmentId: f.assignmentId, dayOfWeek: Number(f.day), start: f.start, end: f.end, room: f.room || undefined });
    setModal(null); reload(); toast('Tersimpan');
  }
  return (
    <>
      <PageHeader title="Jadwal & penugasan" subtitle="Jadwal tidak boleh bentrok untuk guru, kelas, maupun ruang. Sistem menolak jadwal yang tumpang tindih."
        actions={isAdmin ? <><button className="btn-ghost" onClick={() => { setF({}); setModal('asg'); }}>Tugaskan guru</button><button className="btn-primary" onClick={() => { setF({ day: '1', start: '07:00', end: '07:40' }); setModal('sch'); }}>Tambah jadwal</button></> : undefined} />
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'jadwal', label: 'Jadwal pelajaran' }, { key: 'asg', label: 'Penugasan mengajar' }]} />

      {tab === 'jadwal' && (
        <>
          <div className="max-w-xs mb-4"><Select label="Filter kelas" value={classId} onChange={setClassId}><option value="">Semua kelas</option>{classes.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></div>
          {schedules.loading && <LoadingBlock />}
          {schedules.error && <ErrorBox message={schedules.error} onRetry={schedules.reload} />}
          <div className="card">{schedules.data?.length === 0 ? <Empty title="Belum ada jadwal" /> : (
            <SortableTable rows={schedules.data?.slice().sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.start.localeCompare(b.start)) ?? []} actions columns={[
              { key: 'dayOfWeek', label: 'Hari' },
              { key: 'start', label: 'Jam' },
              { key: 'class', label: 'Kelas', value: s => s.class.name },
              { key: 'subject', label: 'Mapel', value: s => s.subject.name },
              { key: 'teacher', label: 'Guru', value: s => s.teacher.name },
              { key: 'room', label: 'Ruang' }
            ]}>
              {(s) => (
                <tr key={s.id}><td className="td">{DAYS[s.dayOfWeek]}</td><td className="td whitespace-nowrap">{s.start}–{s.end}</td><td className="td">{s.class.name}</td><td className="td font-semibold">{s.subject.name}</td><td className="td">{s.teacher.name}</td><td className="td">{s.room ?? '-'}</td>
                  <td className="td text-right">{isAdmin && <button className="text-[#8E2620] font-bold" onClick={() => setConfirm({ text: 'Nonaktifkan jadwal ini? Riwayat absensi tetap tersimpan.', run: () => del(`/schedules/${s.id}`) })}>Nonaktifkan</button>}</td></tr>)}
            </SortableTable>)}</div>
        </>
      )}
      {tab === 'asg' && (
        <div className="card">{assignments.data?.length === 0 ? <Empty title="Belum ada penugasan" hint="Tugaskan guru ke kelas dan mapel sebelum membuat jadwal." /> : (
          <SortableTable rows={assignments.data ?? []} actions columns={[
            { key: 'teacher', label: 'Guru', value: a => a.teacher?.name ?? a.teacherName },
            { key: 'class', label: 'Kelas', value: a => a.class.name },
            { key: 'subject', label: 'Mapel', value: a => a.subject.name }
          ]}>
            {(a) => <tr key={a.id}><td className="td font-semibold">{a.teacher?.name ?? a.teacherName}</td><td className="td">{a.class.name}</td><td className="td">{a.subject.name}</td>
              <td className="td text-right">{isAdmin && <button className="text-[#8E2620] font-bold" onClick={() => setConfirm({ text: 'Hapus penugasan ini? Hanya bisa bila belum ada jadwal, absensi, atau nilai.', run: () => del(`/assignments/${a.id}`) })}>Hapus</button>}</td></tr>}
          </SortableTable>)}</div>
      )}

      {modal === 'asg' && <FormDrawer title="Tugaskan guru" subtitle="Tentukan pengampu untuk kelas dan mata pelajaran."
        onClose={() => setModal(null)} onSubmit={submit} disabled={!f.teacherId || !f.classId || !f.subjectId}>
        <FormSection title="Penugasan mengajar" icon="users">
          <Field label="Guru"><Select value={f.teacherId ?? ''} onChange={(v) => setF({ ...f, teacherId: v })}><option value="">Pilih…</option>{teachers.data?.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}</Select></Field>
          <Field label="Kelas"><Select value={f.classId ?? ''} onChange={(v) => setF({ ...f, classId: v })}><option value="">Pilih…</option>{classes.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          <Field label="Mata pelajaran"><Select value={f.subjectId ?? ''} onChange={(v) => setF({ ...f, subjectId: v })}><option value="">Pilih…</option>{subjects.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
        </FormSection>
      </FormDrawer>}
      {modal === 'sch' && <FormDrawer title="Tambah jadwal" subtitle="Pilih penugasan dan waktu pelajaran."
        onClose={() => setModal(null)} onSubmit={submit} disabled={!f.assignmentId || !f.start || !f.end}>
        <FormSection title="Jadwal pelajaran" icon="cal">
          <Field label="Penugasan"><Select value={f.assignmentId ?? ''} onChange={(v) => setF({ ...f, assignmentId: v })}><option value="">Pilih…</option>{assignments.data?.map((a) => <option key={a.id} value={a.id}>{a.subject.name} · {a.class.name} · {a.teacher?.name ?? a.teacherName}</option>)}</Select></Field>
          <Field label="Hari"><Select value={f.day ?? '1'} onChange={(v) => setF({ ...f, day: v })}>{[1, 2, 3, 4, 5, 6].map((d) => <option key={d} value={d}>{DAYS[d]}</option>)}</Select></Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Mulai"><input type="time" className="input" value={f.start ?? ''} onChange={(e) => setF({ ...f, start: e.target.value })} /></Field><Field label="Selesai"><input type="time" className="input" value={f.end ?? ''} onChange={(e) => setF({ ...f, end: e.target.value })} /></Field></div>
          <Field label="Ruang (opsional)"><input className="input" value={f.room ?? ''} onChange={(e) => setF({ ...f, room: e.target.value })} /></Field>
        </FormSection>
      </FormDrawer>}
      <Confirm open={!!confirm} danger title="Konfirmasi" text={confirm?.text ?? ''} onClose={() => setConfirm(null)} onConfirm={async () => { await confirm?.run(); setConfirm(null); reload(); }} />
    </>
  );
}
