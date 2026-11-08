'use client';
import Link from 'next/link';
import { useApi } from '@/lib/api';
import { Empty, ErrorBox, LoadingBlock, PageHeader } from '@/components/ui';

export default function Nilai() {
  const { data, error, loading, reload } = useApi<any[]>('/assignments');
  return (
    <>
      <PageHeader title="Penilaian" subtitle="Pilih kelas dan mata pelajaran yang Anda ampu." />
      {loading && <LoadingBlock />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && data.length === 0 && <div className="card"><Empty title="Belum ada penugasan mengajar" hint="Minta admin menugaskan Anda ke kelas dan mata pelajaran." /></div>}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {data?.map((a) => (
          <Link key={a.id} href={`/nilai/${a.id}`} className="card hover:border-brand block">
            <div className="text-lg font-extrabold">{a.subject.name}</div>
            <div className="text-muted">{a.class.name}</div>
          </Link>
        ))}
      </div>
    </>
  );
}
