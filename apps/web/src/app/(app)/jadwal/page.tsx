'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useApi } from '@/lib/api';
import { DAYS } from '@/lib/format';
import { Empty, ErrorBox, LoadingBlock, PageHeader, Tabs } from '@/components/ui';

export default function Jadwal() {
  const [day, setDay] = useState(String(((new Date().getDay() + 6) % 7) + 1));
  const { data, error, loading, reload } = useApi<any[]>(`/schedules?day=${day}`);
  return (
    <>
      <PageHeader title="Jadwal mengajar" subtitle="Pilih hari, lalu buka jam pelajaran untuk mengisi absensi." />
      <Tabs value={day} onChange={setDay} tabs={[1, 2, 3, 4, 5, 6].map((d) => ({ key: String(d), label: DAYS[d] }))} />
      {loading && <LoadingBlock />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && data.length === 0 && <div className="card"><Empty title="Tidak ada jadwal di hari ini" /></div>}
      <ul className="space-y-3">
        {data?.map((s) => (
          <li key={s.id} className="card !p-4 flex flex-wrap items-center justify-between gap-3">
            <div><div className="font-bold">{s.subject.name} · {s.class.name}</div><div className="text-sm text-muted">{s.start}–{s.end}{s.room ? ` · Ruang ${s.room}` : ''}</div></div>
            <Link href={`/absensi/${s.id}`} className="btn-primary !min-h-[44px]">Absensi</Link>
          </li>
        ))}
      </ul>
    </>
  );
}
