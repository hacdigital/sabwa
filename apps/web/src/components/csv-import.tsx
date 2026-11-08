'use client';
import { useState } from 'react';
import { post } from '@/lib/api';
import { useToast } from './ui';

/** Impor CSV all-or-nothing: bila ada baris salah, tidak ada yang tersimpan dan daftar kesalahan ditampilkan. */
export function CsvImport({ endpoint, columns, sample, onDone }: { endpoint: string; columns: string; sample: string; onDone: (r: any) => void }) {
  const toast = useToast();
  const [csv, setCsv] = useState('');
  const [errors, setErrors] = useState<{ row: number; message: string }[]>([]);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true); setErrors([]);
    try { const r = await post(endpoint, { csv }); toast(`${r.created} data diimpor`); onDone(r); }
    catch (e: any) {
      const errs = (e.details as any)?.errors;
      if (Array.isArray(errs)) setErrors(errs); else toast(e.message, 'error');
    } finally { setBusy(false); }
  }
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">Kolom: <strong>{columns}</strong>. Baris pertama adalah judul kolom. Bila ada satu baris salah, seluruh impor dibatalkan.</p>
      <input type="file" accept=".csv,text/csv" aria-label="Pilih file CSV" className="input" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setCsv(await f.text()); }} />
      <textarea className="input min-h-[140px] font-mono text-sm" placeholder={sample} value={csv} onChange={(e) => setCsv(e.target.value)} aria-label="Isi CSV" />
      {errors.length > 0 && <div role="alert" className="rounded-2xl bg-[#FDEDEC] text-[#8E2620] p-4 text-sm"><p className="font-bold mb-1">Impor dibatalkan. Perbaiki:</p><ul className="list-disc pl-5 max-h-40 overflow-y-auto">{errors.map((x, i) => <li key={i}>Baris {x.row}: {x.message}</li>)}</ul></div>}
      <div className="text-right"><button className="btn-primary" disabled={busy || !csv.trim()} onClick={submit}>{busy ? 'Mengimpor…' : 'Impor'}</button></div>
    </div>
  );
}
