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

  const [q, setQ] = useState('');
  const [view, setView] = useState<'all' | 'todo' | 'absent'>('all');
  const locked = !data.editable || !!data.holiday;
  const setAll = (v: string) => { const m: Record<string, string | null> = {}; data.students.forEach((s) => (m[s.id] = v)); setMarks(m); };
  const shown = data.students.filter((s) => {
    if (q && !`${s.name} ${s.nis ?? ''}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (view === 'todo') return !marks[s.id];
    if (view === 'absent') return !!marks[s.id] && marks[s.id] !== 'HADIR';
    return true;
  });
  const absentN = filled - (counts.HADIR ?? 0);
  const summary: [string, number, string][] = [['Hadir', counts.HADIR ?? 0, 'HADIR'], ...(withLate ? [['Terlambat', counts.TERLAMBAT ?? 0, 'TERLAMBAT'] as [string, number, string]] : []), ['Sakit', counts.SAKIT ?? 0, 'SAKIT'], ['Izin', counts.IZIN ?? 0, 'IZIN'], ['Alpa', counts.ALPA ?? 0, 'ALPA'], ['Belum', total - filled, '']];

  return (
    <div className="max-w-5xl mx-auto">
      <header className="relative overflow-hidden text-white rounded-3xl p-5 sm:p-6 mb-4 shadow-lift" style={{ background: 'linear-gradient(135deg,#0E7C7B,#0A4F55 60%,#06363B)' }}>
        <div className="absolute inset-0 grid-lines opacity-60" aria-hidden="true" />
        <div className="relative flex flex-wrap items-end justify-between gap-3">
          <div><h1 className="font-display text-2xl sm:text-3xl font-extrabold">{title}</h1><p className="text-[#CFE6E4] text-sm">{subtitle}</p></div>
          <div className="text-right"><div className="text-3xl font-extrabold leading-none">{filled}<span className="text-lg text-[#9FCBC8]">/{total}</span></div><div className="text-xs text-[#CFE6E4]">sudah diisi</div></div>
        </div>
        <div className="relative mt-3 h-2 rounded-full bg-white/20 overflow-hidden" aria-hidden="true"><div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${total ? (filled / total) * 100 : 0}%` }} /></div>
        <div className="relative grid gap-2 mt-4 grid-cols-3 sm:grid-cols-6" aria-label="Ringkasan absensi">
          {summary.map(([l, n, k]) => <div key={l} className="rounded-xl bg-white/[0.12] py-2 text-center"><div className="text-xl font-extrabold leading-tight" style={k ? { color: k === 'HADIR' ? '#7EE3C8' : k === 'ALPA' ? '#FFB4AE' : undefined } : undefined}>{n}</div><div className="text-[11px] text-[#D6EAE8]">{l}</div></div>)}
        </div>
      </header>

      <div className="flex flex-wrap items-end gap-3 mb-4 no-print">
        <Field label="Tanggal"><input type="date" className="input" value={date} onChange={(e) => e.target.value && onDate(e.target.value)} /></Field>
        {data.holiday && <Badge tone="amber">Tidak ada absensi: {data.holiday}</Badge>}
        {data.dayMatches === false && <Badge tone="amber">Tanggal ini bukan hari jadwal pelajaran</Badge>}
        {!data.editable && <Badge tone="gray">Batas waktu ubah terlewat — hubungi admin untuk koreksi</Badge>}
      </div>

      {!locked && (
        <div className="rounded-3xl border-2 border-dashed border-brand bg-brand-soft p-4 mb-4 flex flex-wrap items-center gap-3 no-print">
          <button type="button" onClick={() => setAll('HADIR')} className="btn-primary min-h-[56px] flex-1 min-w-[220px] text-[17px]">✓ Hadirkan semua ({total})</button>
          <p className="text-sm text-muted flex-1 min-w-[220px]">Semua siswa langsung berstatus hadir. Setelah itu ketuk <b>Sakit / Izin / Alpa</b> pada siswa yang tidak hadir — status tiap siswa tetap bisa diubah.</p>
          {filled > 0 && <button type="button" className="btn-ghost !min-h-[44px]" onClick={() => setMarks({})}>Kosongkan</button>}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 mb-3 no-print">
        <input className="input flex-1 min-w-[180px] !min-h-[44px]" placeholder="Cari nama atau NIS…" aria-label="Cari siswa" value={q} onChange={(e) => setQ(e.target.value)} />
        <div role="tablist" className="flex gap-1.5">
          {([['all', `Semua ${total}`], ['todo', `Belum ${total - filled}`], ['absent', `Tidak hadir ${absentN}`]] as const).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={view === k} onClick={() => setView(k)} className={`min-h-[44px] px-3.5 rounded-xl text-[13px] font-bold border-[1.5px] ${view === k ? 'bg-brand-dark text-white border-brand-dark' : 'bg-surface text-muted border-[var(--field-border)]'}`}>{l}</button>
          ))}
        </div>
      </div>

      {shown.length === 0 && <div className="card text-center text-muted">Tidak ada siswa pada tampilan ini.</div>}
      <ul className="grid gap-3 md:grid-cols-2 pb-36">
        {shown.map((s, i) => (
          <li key={s.id} className="bg-surface border border-line rounded-[18px] p-3.5 space-y-2.5">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-brand-tint text-brand-dark font-extrabold text-[13px] flex items-center justify-center shrink-0">{initials(s.name)}</div>
              <span className="font-bold text-[15px] min-w-0 break-words">{s.name}</span>
              {s.nis && <span className="text-xs text-muted ml-auto shrink-0">{s.nis}</span>}
            </div>
            <StatusPicker withLate={withLate} value={marks[s.id] ?? null} disabled={locked} onChange={(v) => setMarks((m) => ({ ...m, [s.id]: v }))} />
            {(marks[s.id] === 'SAKIT' || marks[s.id] === 'IZIN' || notes[s.id]) && data.editable && (
              <input className="input !min-h-[40px] text-sm" placeholder="Keterangan (opsional)" maxLength={300} value={notes[s.id] ?? ''} onChange={(e) => setNotes((n) => ({ ...n, [s.id]: e.target.value }))} aria-label={`Keterangan ${s.name}`} />
            )}
          </li>
        ))}
      </ul>

      <div className="fixed bottom-[60px] lg:bottom-0 inset-x-0 lg:left-[284px] z-20 bg-surface/95 backdrop-blur border-t border-line px-4 py-3 no-print">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center gap-3">
          <div className="shrink-0"><div className="font-extrabold">{filled} / {total}</div><div className="text-xs text-muted">{absentN > 0 ? `${absentN} tidak hadir` : 'siswa terisi'}</div></div>
          {needsReason && <input className="input flex-1 min-w-[180px] !min-h-[44px]" placeholder="Alasan koreksi (wajib)" value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Alasan koreksi" />}
          <button className="btn-primary flex-1 min-w-[160px]" disabled={blocked} onClick={save}>{busy ? 'Menyimpan…' : filled < total ? `Lengkapi dulu (${total - filled} belum)` : 'Simpan absensi'}</button>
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
