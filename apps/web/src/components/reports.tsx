'use client';
import { SortableTable } from '@/components/sortable-table';
import { useState } from 'react';
import { useApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Empty, ErrorBox, Field, LoadingBlock, PageHeader, Select } from './ui';
import { fmtDate, monthStartStr, todayStr } from '@/lib/format';

export function ExportBar({ base }: { base: string }) {
  // Unduhan lewat tautan biasa: cookie sesi dikirim otomatis, tanpa membaca file ke memori JS.
  const sep = base.includes('?') ? '&' : '?';
  return (
    <div className="flex flex-wrap gap-2 no-print">
      <a className="btn-ghost" href={`/api${base}${sep}format=xlsx`}>Unduh Excel</a>
      <a className="btn-ghost" href={`/api${base}${sep}format=pdf`}>Unduh PDF berwarna</a>
      <a className="btn-ghost" href={`/api${base}${sep}format=print`} target="_blank" rel="noopener"
        title="Buka PDF A4 dengan margin jilid 25 mm, lalu pilih ikon cetak">Cetak hitam putih</a>
    </div>
  );
}

export function StudentAttendanceReport({ lockedClassId, title = 'Rekap absensi siswa' }: { lockedClassId?: string; title?: string }) {
  const { me } = useAuth();
  const isGuru = me?.user.role === 'GURU';
  const [type, setType] = useState<'daily' | 'lesson'>(lockedClassId || !isGuru ? 'daily' : 'lesson');
  const [from, setFrom] = useState(monthStartStr());
  const [to, setTo] = useState(todayStr());
  const [classId, setClassId] = useState(lockedClassId ?? '');
  const classes = useApi<any[]>(lockedClassId ? null : '/academic/classes');
  const qs = `type=${type}&from=${from}&to=${to}${classId ? `&classId=${classId}` : ''}`;
  const { data, error, loading, reload } = useApi<any>(`/reports/attendance/students?${qs}`);

  return (
    <>
      <PageHeader title={title} subtitle="Persentase hadir menghitung Hadir dan Terlambat dari seluruh catatan." actions={<ExportBar base={`/reports/attendance/students?${qs}`} />} />
      <div className="card mb-5 no-print grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {!lockedClassId && <Field label="Jenis"><Select value={type} onChange={(v) => setType(v as any)}>{(!isGuru || me?.homeroom) && <option value="daily">Harian (wali kelas)</option>}<option value="lesson">Per mata pelajaran</option></Select></Field>}
        <Field label="Dari"><input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="Sampai"><input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        {!lockedClassId && <Field label="Kelas"><Select value={classId} onChange={setClassId}><option value="">Semua kelas</option>{classes.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>}
      </div>
      {loading && <LoadingBlock />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && (
        <div className="card">
          <p className="text-sm text-muted mb-3">Periode {fmtDate(data.period.from)} s.d. {fmtDate(data.period.to)}</p>
          {data.items.length === 0 ? <Empty title="Belum ada data pada periode ini" /> : (
            <SortableTable rows={data.items} columns={[
              { key: 'name', label: 'Nama' },
              { key: 'className', label: 'Kelas' },
              { key: 'hadir', label: 'Hadir' },
              { key: 'terlambat', label: 'Terlambat' },
              { key: 'sakit', label: 'Sakit' },
              { key: 'izin', label: 'Izin' },
              { key: 'alpa', label: 'Alpa' },
              { key: 'percent', label: '% Hadir' }
            ]}>
              {(r: any) => (
                <tr key={r.studentId}><td className="td font-semibold">{r.name}</td><td className="td">{r.className}</td><td className="td">{r.hadir}</td><td className="td">{r.terlambat}</td><td className="td">{r.sakit}</td><td className="td">{r.izin}</td><td className="td">{r.alpa}</td><td className="td font-bold">{r.percent ?? '-'}{r.percent != null && '%'}</td></tr>
              )}
            </SortableTable>
          )}
        </div>
      )}
    </>
  );
}

export function TeacherAttendanceReport() {
  const [from, setFrom] = useState(monthStartStr());
  const [to, setTo] = useState(todayStr());
  const qs = `from=${from}&to=${to}`;
  const { data, error, loading, reload } = useApi<any>(`/reports/attendance/teachers?${qs}`);
  const showLate = data?.items.some((r: { terlambat: number }) => r.terlambat > 0);
  return (
    <>
      <PageHeader title="Rekap kehadiran guru" actions={<ExportBar base={`/reports/attendance/teachers?${qs}`} />} />
      <div className="card mb-5 no-print grid sm:grid-cols-2 gap-4 max-w-xl">
        <Field label="Dari"><input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="Sampai"><input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
      </div>
      {loading && <LoadingBlock />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && <div className="card">{data.items.length === 0 ? <Empty title="Belum ada data" /> : (
        <SortableTable rows={data.items} columns={[
          { key: 'name', label: 'Guru' },
          { key: 'hadir', label: 'Hadir' },
          { key: 'sakit', label: 'Sakit' },
          { key: 'izin', label: 'Izin' },
          { key: 'alpa', label: 'Alpa' },
          { key: 'dinas', label: 'Dinas' },
          ...(showLate ? [{ key: 'terlambat', label: 'Terlambat' }] : []),
          { key: 'percent', label: '% Hadir' }
        ]}>
          {(r: any) => <tr key={r.teacherId}><td className="td font-semibold">{r.name}</td><td className="td">{r.hadir}</td><td className="td">{r.sakit}</td><td className="td">{r.izin}</td><td className="td">{r.alpa}</td><td className="td">{r.dinas}</td>{showLate && <td className="td">{r.terlambat}</td>}<td className="td font-bold">{r.percent ?? '-'}{r.percent != null && '%'}</td></tr>}
        </SortableTable>
      )}</div>}
    </>
  );
}

export function GradeRecapReport() {
  const classes = useApi<any[]>('/academic/classes');
  const [classId, setClassId] = useState('');
  const { data, error, loading, reload } = useApi<any>(classId ? `/reports/grades?classId=${classId}` : null);
  return (
    <>
      <PageHeader title="Rekap nilai akhir" actions={classId ? <ExportBar base={`/reports/grades?classId=${classId}`} /> : undefined} />
      <div className="card mb-5 max-w-sm no-print"><Field label="Kelas"><Select value={classId} onChange={setClassId}><option value="">Pilih kelas…</option>{classes.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field></div>
      {classId && (error ? <ErrorBox message={error} onRetry={reload} /> : !data || loading ? <LoadingBlock /> : (
        <div className="card"><p className="text-sm text-muted mb-3">{data.semester}. Nilai akhir hanya terisi bila bobot komponen mapel tepat 100%.</p>
          <SortableTable rows={data.items} columns={[
            { key: 'name', label: 'Nama' },
            ...data.subjects.map((subject: string) => ({ key: `subject:${subject}`, label: subject, value: (row: any) => row.finals[subject] })),
            { key: 'average', label: 'Rata-rata' }
          ]}>
            {(r: any) => <tr key={r.studentId ?? r.nis}><td className="td font-semibold">{r.name}</td>{data.subjects.map((s: string) => <td key={s} className="td">{r.finals[s] ?? '-'}</td>)}<td className="td font-bold">{r.average ?? '-'}</td></tr>}
          </SortableTable></div>
      ))}
    </>
  );
}
