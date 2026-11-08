'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { post, useApi } from '@/lib/api';
import { AttendanceSheet } from '@/components/attendance-sheet';
import { ErrorBox, LoadingBlock } from '@/components/ui';
import { longDate, todayStr } from '@/lib/format';

export default function LessonAttendance() {
  const { scheduleId } = useParams<{ scheduleId: string }>();
  const [date, setDate] = useState(todayStr());
  const { data, error, loading, reload } = useApi<any>(`/attendance/lesson/${scheduleId}?date=${date}`);
  const title = data ? `${data.schedule.subject} · ${data.schedule.className}` : 'Absensi mata pelajaran';
  return (
    <>
      <div className="no-print mb-4"><Link href="/jadwal" className="text-brand font-bold">← Kembali ke jadwal</Link></div>
      {loading && <LoadingBlock />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && (
        <AttendanceSheet
          title={title} subtitle={longDate(data.date)} date={date} onDate={setDate} data={data} withLate kind="lesson"
          onSave={async (records, reason) => post(`/attendance/lesson/${scheduleId}`, { date: data.date, records, reason })}
          onSaved={reload}
        />
      )}
    </>
  );
}
