'use client';
import { useEffect, useState } from 'react';
import { post, useApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Badge, ErrorBox, Field, LoadingBlock, PageHeader, StatusChip, StatusPicker, useToast } from '@/components/ui';
import { todayStr } from '@/lib/format';

export default function AbsensiGuru() {
  const toast = useToast();
  const { me } = useAuth();
  const isAdmin = me?.user.role === 'ADMIN';
  const [date, setDate] = useState(todayStr());
  const { data, error, loading, reload } = useApi<any>(`/attendance/teachers?date=${date}`);
  const [marks, setMarks] = useState<Record<string, string | null>>({});
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) { const m: any = {}; data.teachers.forEach((t: any) => (m[t.id] = t.status)); setMarks(m); setReason(''); } }, [data]);

  const total = data?.teachers.length ?? 0;
  const filled = Object.values(marks).filter(Boolean).length;
  const hasExisting = data?.teachers.some((t: any) => t.status);
  const save = async () => {
    setBusy(true);
    try { await post('/attendance/teachers', { date, records: data.teachers.map((t: any) => ({ teacherId: t.id, status: marks[t.id] })), reason: hasExisting ? reason : undefined }); toast('Absensi guru tersimpan'); reload(); }
    catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <>
      <PageHeader title="Absensi guru" subtitle={isAdmin ? 'Catat kehadiran guru. Belum dicatat tidak sama dengan alpa.' : 'Rekap kehadiran guru (hanya lihat).'} />
      <div className="flex flex-wrap items-end gap-3 mb-4"><Field label="Tanggal"><input type="date" className="input" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></Field>{data?.holiday && <Badge tone="amber">Libur: {data.holiday}</Badge>}</div>
      {loading && <LoadingBlock />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && (
        <>
          {isAdmin && !data.holiday && <button className="w-full min-h-[52px] rounded-2xl border-2 border-dashed border-brand bg-brand-soft text-brand-dark font-extrabold mb-4" onClick={() => { const m: any = {}; data.teachers.forEach((t: any) => (m[t.id] = 'HADIR')); setMarks(m); }}>✓ Hadirkan semua guru</button>}
          <ul className="grid gap-3 md:grid-cols-2 pb-36">{data.teachers.map((t: any) => (
            <li key={t.id} className="bg-surface border border-line rounded-[18px] p-3.5 space-y-2.5"><div className="font-bold">{t.name} <span className="text-xs text-muted font-normal">{t.nip ?? ''}</span></div>
              {isAdmin ? <StatusPicker withLate value={marks[t.id] ?? null} onChange={(v) => setMarks((m) => ({ ...m, [t.id]: v }))} disabled={!!data.holiday} /> : <StatusChip status={t.status} emptyLabel="Belum dicatat" />}
              {isAdmin && <div className="flex"><button className={`min-h-[40px] px-4 rounded-xl text-[13px] font-bold border-[1.5px] ${marks[t.id] === 'DINAS' ? 'bg-[#6B4BC2] text-white border-[#6B4BC2]' : 'bg-surface text-muted border-[var(--field-border)]'}`} onClick={() => setMarks((m) => ({ ...m, [t.id]: 'DINAS' }))} disabled={!!data.holiday}>Dinas luar</button></div>}
            </li>))}</ul>
          {isAdmin && (
            <div className="fixed bottom-[60px] lg:bottom-0 inset-x-0 lg:left-[284px] z-20 bg-surface border-t border-line px-4 py-3"><div className="max-w-3xl mx-auto flex flex-wrap items-center gap-3">
              <div><div className="font-extrabold">{filled} / {total}</div><div className="text-xs text-muted">guru terisi</div></div>
              {hasExisting && <input className="input flex-1 min-w-[180px] !min-h-[44px]" placeholder="Alasan koreksi (wajib)" aria-label="Alasan koreksi" value={reason} onChange={(e) => setReason(e.target.value)} />}
              <button className="btn-primary flex-1 min-w-[160px]" disabled={busy || filled < total || (hasExisting && reason.trim().length < 3) || !!data.holiday} onClick={save}>{filled < total ? 'Lengkapi dulu' : 'Simpan absensi'}</button></div></div>
          )}
        </>
      )}
    </>
  );
}
