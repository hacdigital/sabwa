'use client';
import { useEffect, useMemo, useState } from 'react';
import { Badge, Field, StatusPicker, useToast, Modal } from './ui';
import { initials, STATUS_LABEL } from '@/lib/format';
import Link from 'next/link';

interface Row { id: string; name: string; nis?: string | null; status: string | null; note?: string | null }
interface Props {
  title: string; subtitle: string; date: string; onDate: (d: string) => void;
  data: { students: Row[]; editable: boolean; holiday?: string | null; correctionNeedsReason?: boolean; dayMatches?: boolean };
  withLate?: boolean; kind: 'lesson' | 'daily';
  onSave: (records: { studentId: string; status: string; note?: string }[], reason?: string) => Promise<{ alpa: number; saved: number }>;
  onSaved: () => void;
}

/** Lembar absensi: semua siswa wajib diisi sebelum menyimpan (mengikuti desain Absensi). */
export function AttendanceSheet({ title, subtitle, date, onDate, data, withLate, kind, onSave, onSaved }: Props) {
  const toast = useToast();
  const [marks, setMarks] = useState<Record<string, string | null>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ alpa: number } | null>(null);

  useEffect(() => {
    const m: Record<string, string | null> = {}; const n: Record<string, string> = {};
    data.students.forEach((s) => { m[s.id] = s.status; if (s.note) n[s.id] = s.note; });
    setMarks(m); setNotes(n); setReason(''); setDone(null);
  }, [data]);

  const total = data.students.length;
  const filled = data.students.filter((s) => marks[s.id]).length;
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    Object.values(marks).forEach((v) => { if (v) c[v] = (c[v] ?? 0) + 1; });
    return c;
  }, [marks]);
  const needsReason = !!data.correctionNeedsReason && data.students.some((s) => s.status);
  const blocked = !data.editable || filled < total || busy || (needsReason && reason.trim().length < 3) || !!data.holiday;

  async function save() {
    setBusy(true);
    try {
      const r = await onSave(data.students.map((s) => ({ studentId: s.id, status: marks[s.id]!, ...(notes[s.id] ? { note: notes[s.id] } : {}) })), needsReason ? reason : undefined);
      setDone({ alpa: r.alpa });
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }

  const summary: [string, number][] = [['Hadir', counts.HADIR ?? 0], ...(withLate ? [['Terlambat', counts.TERLAMBAT ?? 0] as [string, number]] : []), ['Sakit', counts.SAKIT ?? 0], ['Izin', counts.IZIN ?? 0], ['Alpa', counts.ALPA ?? 0], ['Belum', total - filled]];

  return (
    <div className="max-w-3xl mx-auto">
      <header className="relative overflow-hidden text-white rounded-3xl p-5 mb-4 shadow-lift" style={{ background: 'linear-gradient(135deg,#0E7C7B,#0A4F55 60%,#06363B)' }}>
        <div className="absolute inset-0 grid-lines opacity-60" aria-hidden="true" />
        <h1 className="relative font-display text-2xl font-extrabold">{title}</h1>
        <p className="relative text-[#CFE6E4] text-sm">{subtitle}</p>
        <div className="relative mt-3 h-1.5 rounded-full bg-white/20 overflow-hidden" aria-hidden="true"><div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${total ? (filled / total) * 100 : 0}%` }} /></div>
        <div className="relative grid gap-1.5 mt-4" style={{ gridTemplateColumns: `repeat(${summary.length},minmax(0,1fr))` }} aria-label="Ringkasan absensi">
          {summary.map(([l, n]) => <div key={l} className="rounded-xl bg-white/[0.12] py-1.5 text-center"><div className="text-lg font-extrabold leading-tight">{n}</div><div className="text-[11px] text-[#D6EAE8]">{l}</div></div>)}
        </div>
      </header>

      <div className="flex flex-wrap items-end gap-3 mb-4 no-print">
        <Field label="Tanggal"><input type="date" className="input" value={date} onChange={(e) => e.target.value && onDate(e.target.value)} /></Field>
        {data.holiday && <Badge tone="amber">Hari libur: {data.holiday}</Badge>}
        {data.dayMatches === false && <Badge tone="amber">Tanggal ini bukan hari jadwal pelajaran</Badge>}
        {!data.editable && <Badge tone="gray">Batas waktu ubah terlewat — hubungi admin untuk koreksi</Badge>}
      </div>

      {data.editable && !data.holiday && (
        <>
          <button type="button" onClick={() => { const m: any = {}; data.students.forEach((s) => (m[s.id] = 'HADIR')); setMarks(m); }}
            className="w-full min-h-[52px] rounded-2xl border-2 border-dashed border-brand bg-brand-soft text-brand-dark font-extrabold mb-2">✓ Tandai semua hadir</button>
          <p className="text-sm text-muted mb-4">Lalu ubah siswa yang tidak hadir. Periksa dulu sebelum menyimpan.</p>
        </>
      )}

      <ul className="space-y-3 pb-32">
        {data.students.map((s) => (
          <li key={s.id} className="bg-white border border-line rounded-[18px] p-3.5 space-y-2.5">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-brand-tint text-brand-dark font-extrabold text-[13px] flex items-center justify-center shrink-0">{initials(s.name)}</div>
              <span className="font-bold text-[15px]">{s.name}</span>
              {s.nis && <span className="text-xs text-muted ml-auto">{s.nis}</span>}
            </div>
            <StatusPicker withLate={withLate} value={marks[s.id] ?? null} disabled={!data.editable || !!data.holiday} onChange={(v) => setMarks((m) => ({ ...m, [s.id]: v }))} />
            {(marks[s.id] === 'SAKIT' || marks[s.id] === 'IZIN' || notes[s.id]) && data.editable && (
              <input className="input !min-h-[40px] text-sm" placeholder="Keterangan (opsional)" maxLength={300} value={notes[s.id] ?? ''} onChange={(e) => setNotes((n) => ({ ...n, [s.id]: e.target.value }))} aria-label={`Keterangan ${s.name}`} />
            )}
          </li>
        ))}
      </ul>

      <div className="fixed bottom-[60px] lg:bottom-0 inset-x-0 lg:left-[272px] z-20 bg-white border-t border-line px-4 py-3 no-print">
        <div className="max-w-3xl mx-auto flex flex-wrap items-center gap-3">
          <div className="shrink-0"><div className="font-extrabold">{filled} / {total}</div><div className="text-xs text-muted">siswa terisi</div></div>
          {needsReason && <input className="input flex-1 min-w-[180px] !min-h-[44px]" placeholder="Alasan koreksi (wajib)" value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Alasan koreksi" />}
          <button className="btn-primary flex-1 min-w-[160px]" disabled={blocked} onClick={save}>{busy ? 'Menyimpan…' : filled < total ? 'Lengkapi dulu' : 'Simpan absensi'}</button>
        </div>
      </div>

      <Modal open={!!done} title="Absensi tersimpan" onClose={() => { setDone(null); onSaved(); }}>
        <p className="text-muted leading-relaxed">{done && done.alpa > 0
          ? `${done.alpa} siswa tercatat alpa. Bila tetap tanpa keterangan, orang tua diberi kabar sesuai jadwal sekolah. Ubah statusnya sebelum itu dan pesan otomatis dibatalkan.`
          : 'Tidak ada siswa alpa, jadi tidak ada pesan yang perlu dikirim ke orang tua.'}</p>
        <div className="mt-6 flex flex-col gap-3">
          <Link href="/dashboard" className="btn-primary">Kembali ke dasbor</Link>
          <button className="btn-ghost" onClick={() => { setDone(null); onSaved(); }}>Ubah absensi</button>
        </div>
      </Modal>
    </div>
  );
}
