'use client';
import { useState } from 'react';
import { post, useApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { AttendanceSheet } from '@/components/attendance-sheet';
import { ErrorBox, LoadingBlock, Select, Field } from '@/components/ui';
import { longDate, todayStr } from '@/lib/format';

export default function DailyAttendance() {
  const { me } = useAuth();
  const isGuru = me?.user.role === 'GURU';
  const classes = useApi<any[]>(!isGuru ? '/academic/classes' : null);
  const [picked, setPicked] = useState('');
  const classId = isGuru ? me?.homeroom?.classId : picked;
  const [date, setDate] = useState(todayStr());
  const { data, error, loading, reload } = useApi<any>(classId ? `/attendance/daily?classId=${classId}&date=${date}` : null);

  if (isGuru && !me?.homeroom) return <div className="card">Anda bukan wali kelas aktif.</div>;
  return (
    <>
      {!isGuru && <div className="mb-4 max-w-xs"><Field label="Kelas"><Select value={picked} onChange={setPicked}><option value="">Pilih kelas…</option>{classes.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field></div>}
      {loading && <LoadingBlock />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && (
        <AttendanceSheet title={`Absensi harian · ${data.className}`} subtitle={longDate(data.date)} date={date} onDate={setDate} data={data} kind="daily"
          onSave={(records, reason) => post('/attendance/daily', { classId, date: data.date, records, reason })} onSaved={reload} />
      )}
    </>
  );
}
