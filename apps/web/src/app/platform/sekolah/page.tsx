'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useApi } from '@/lib/api';
import { ErrorBox, LoadingBlock, PageHeader } from '@/components/ui';
import { Icon } from '@/components/icons';
import { NewSchoolModal } from '@/components/platform/new-school';
import { SchoolActions, ServiceMeter, StateBadge, STATE, type SchoolRow, type State } from '@/components/platform/parts';

const FILTERS: [string, string][] = [['', 'Semua'], ['PERLU_KONFIRMASI', 'Perlu konfirmasi'], ['SEGERA_BERAKHIR', 'Segera berakhir'], ['MENUNGGU_AKTIVASI', 'Menunggu aktivasi'], ['AKTIF', 'Aktif'], ['NONAKTIF', 'Nonaktif']];

export default function SekolahPage() {
  const [q, setQ] = useState('');
  const [flt, setFlt] = useState('');
  const [add, setAdd] = useState(false);
  const list = useApi<SchoolRow[]>(`/platform/tenants${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`);
  useEffect(() => { if (typeof window !== 'undefined' && new URLSearchParams(location.search).get('baru')) setAdd(true); }, []);
  const rows = useMemo(() => (list.data ?? []).filter((r) => !flt || r.state === flt), [list.data, flt]);
  const count = (s: string) => (list.data ?? []).filter((r) => !s || r.state === s).length;

  return (
    <>
      <PageHeader title="Sekolah" subtitle="Semua sekolah, masa layanan 6 bulan, dan jumlah pengguna." actions={<button className="btn-primary" onClick={() => setAdd(true)}><Icon name="plus" size={18} />Tambah sekolah</button>} />
      <div className="card mb-5 space-y-4">
        <div className="relative"><span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted"><Icon name="search" size={19} /></span><input className="input pl-12" type="search" placeholder="Cari nama, slug, atau NPSN…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari sekolah" /></div>
        <div className="flex flex-wrap gap-2">{FILTERS.map(([k, l]) => (
          <button key={k || 'all'} onClick={() => setFlt(k)} aria-pressed={flt === k} className={`min-h-[40px] px-3.5 rounded-2xl text-sm font-bold border-[1.5px] transition ${flt === k ? 'bg-brand-dark text-white border-brand-dark' : 'bg-surface border-[var(--field-border)] hover:border-brand'}`}>{l} <span className="opacity-70">{count(k)}</span></button>))}</div>
      </div>

      {list.loading && !list.data ? <LoadingBlock /> : list.error ? <ErrorBox message={list.error} onRetry={list.reload} /> : rows.length === 0 ? <div className="card text-center text-muted py-10">Tidak ada sekolah yang cocok.</div> : (
        <div className="grid gap-4">
          {rows.map((r) => (
            <article key={r.id} className="card !p-5 transition duration-200 hover:shadow-lift hover:border-brand/25">
              <div className="grid lg:grid-cols-[1.4fr_1fr_1.1fr_auto] gap-4 items-center">
                <div className="min-w-0">
                  <div className="flex items-center gap-3">
                    <span className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0" style={{ background: STATE[r.state as State].color + '22', color: STATE[r.state as State].color }}><Icon name="school" size={23} /></span>
                    <div className="min-w-0"><Link href={`/platform/sekolah/${r.id}`} className="font-display text-lg font-extrabold hover:text-brand block truncate">{r.name}</Link><div className="text-xs text-muted truncate">{r.slug}{r.npsn ? ` · NPSN ${r.npsn}` : ''}</div></div>
                  </div>
                  <div className="mt-2 flex gap-2 flex-wrap">
  <StateBadge state={r.state as State} />

  <span
    className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full ${
      r.waStatus === 'CONNECTED'
        ? 'bg-[#E3ECEA] text-brand-dark'
        : 'bg-[#FFF3D6] text-[#6B4600]'
    }`}
  >
    WA:{' '}
    {r.waStatus === 'CONNECTED'
      ? 'tersambung'
      : r.waStatus === 'PENDING'
        ? 'menunggu'
        : 'belum'}
  </span>
</div>
                </div>
                <dl className="grid grid-cols-3 gap-2 text-center">
                  {[['Siswa', r.usage.students], ['Guru', r.usage.teachers], ['Kelas', r.usage.classes]].map(([l, n]) => <div key={l as string} className="rounded-2xl bg-canvas py-2"><dd className="font-display text-xl font-extrabold tabular-nums">{n}</dd><dt className="text-[11px] text-muted font-semibold">{l}</dt></div>)}
                </dl>
                <ServiceMeter row={r} />
                <div className="flex flex-wrap gap-2 lg:justify-end">
                  <Link href={`/platform/sekolah/${r.id}`} className="btn-ghost !min-h-[40px] !px-3 !text-sm"><Icon name="eye" size={17} />Detail</Link>
                  <a href={`/api/platform/tenants/${r.id}/report`} className="btn-ghost !min-h-[40px] !px-3 !text-sm"><Icon name="download" size={17} />Laporan</a>
                </div>
              </div>
              <div className="mt-4 pt-4 border-t border-line"><SchoolActions row={r} onChanged={list.reload} /></div>
            </article>
          ))}
        </div>
      )}
      <NewSchoolModal open={add} onClose={() => setAdd(false)} onDone={list.reload} />
    </>
  );
}
