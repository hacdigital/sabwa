'use client';
import { useState } from 'react';
import { useApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Empty, ErrorBox, Field, LoadingBlock, PageHeader, Select, TableWrap } from './ui';
import { fmtDate, monthStartStr, todayStr } from '@/lib/format';

export function ExportBar({ base }: { base: string }) {
  // Unduhan lewat tautan biasa: cookie sesi dikirim otomatis, tanpa membaca file ke memori JS.
  const sep = base.includes('?') ? '&' : '?';
  return (
    <div className="flex flex-wrap gap-2 no-print">
      <a className="btn-ghost" href={`/api${base}${sep}format=xlsx`}>Unduh Excel</a>
      <a className="btn-ghost" href={`/api${base}${sep}format=pdf`}>Unduh PDF</a>
      <button className="btn-ghost" onClick={() => window.print()}>Cetak</button>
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
            <TableWrap>
              <thead><tr><th className="th">Nama</th><th className="th">Kelas</th><th className="th">Hadir</th><th className="th">Terlambat</th><th className="th">Sakit</th><th className="th">Izin</th><th className="th">Alpa</th><th className="th">% Hadir</th></tr></thead>
              <tbody>{data.items.map((r: any) => (
                <tr key={r.studentId}><td className="td font-semibold">{r.name}</td><td className="td">{r.className}</td><td className="td">{r.hadir}</td><td className="td">{r.terlambat}</td><td className="td">{r.sakit}</td><td className="td">{r.izin}</td><td className="td">{r.alpa}</td><td className="td font-bold">{r.percent ?? '-'}{r.percent != null && '%'}</td></tr>
              ))}</tbody>
            </TableWrap>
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
        <TableWrap><thead><tr><th className="th">Guru</th><th className="th">Hadir</th><th className="th">Sakit</th><th className="th">Izin</th><th className="th">Alpa</th><th className="th">Dinas</th><th className="th">% Hadir</th></tr></thead>
          <tbody>{data.items.map((r: any) => <tr key={r.teacherId}><td className="td font-semibold">{r.name}</td><td className="td">{r.hadir}</td><td className="td">{r.sakit}</td><td className="td">{r.izin}</td><td className="td">{r.alpa}</td><td className="td">{r.dinas}</td><td className="td font-bold">{r.percent ?? '-'}{r.percent != null && '%'}</td></tr>)}</tbody></TableWrap>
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
      {loading && <LoadingBlock />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && <div className="card"><p className="text-sm text-muted mb-3">{data.semester}. Nilai akhir hanya terisi bila bobot komponen mapel tepat 100%.</p>
        <TableWrap><thead><tr><th className="th">Nama</th>{data.subjects.map((s: string) => <th key={s} className="th">{s}</th>)}<th className="th">Rata-rata</th></tr></thead>
          <tbody>{data.items.map((r: any) => <tr key={r.studentId ?? r.nis}><td className="td font-semibold">{r.name}</td>{data.subjects.map((s: string) => <td key={s} className="td">{r.finals[s] ?? '-'}</td>)}<td className="td font-bold">{r.average ?? '-'}</td></tr>)}</tbody></TableWrap></div>}
    </>
  );
}
