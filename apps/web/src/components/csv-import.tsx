'use client';
import { useState } from 'react';
import { ApiError, post } from '@/lib/api';
import { FormDrawer, FormSection } from './form-drawer';
import { Field, useToast } from './ui';

export function CsvImport({ title, endpoint, columns, sample, onDone, onClose }: {
  title: string; endpoint: string; columns: string; sample: string; onDone: (r: any) => void; onClose: () => void;
}) {
  const toast = useToast();
  const [csv, setCsv] = useState('');
  const [errors, setErrors] = useState<{ row: number; message: string }[]>([]);
  const [reading, setReading] = useState(false);

  async function submit() {
    setErrors([]);
    try {
      const result = await post(endpoint, { csv });
      toast(result.note ?? `${result.created} data diimpor`);
      onDone(result);
    } catch (e) {
      const rows = e instanceof ApiError ? (e.details as { errors?: unknown })?.errors : null;
      if (!Array.isArray(rows) || !rows.length) throw e;
      setErrors(rows);
    }
  }
  return (
    <FormDrawer title={title} subtitle="Pilih berkas atau tempel isi CSV." onClose={onClose}
      onSubmit={submit} disabled={reading || !csv.trim()} submitLabel="Impor" busyLabel="Mengimpor…">
      <FormSection title="Data CSV" icon="doc">
        <p className="text-sm text-muted break-words">Gunakan judul kolom berikut pada baris pertama.</p>
        <p className="rounded-2xl bg-canvas border border-line p-3 text-sm font-semibold break-words">{columns}</p>
        <Field label="Berkas CSV">
          <input type="file" accept=".csv,text/csv" className="input min-w-0 py-2 text-sm" disabled={reading} onChange={async e => {
            const file = e.target.files?.[0];
            if (!file) return;
            setErrors([]); setCsv(''); setReading(true);
            try { setCsv(await file.text()); }
            catch { setErrors([{ row: 0, message: 'Berkas tidak dapat dibaca.' }]); }
            finally { setReading(false); }
          }} />
        </Field>
        <Field label="Isi CSV" hint="Jika ada baris yang salah, seluruh impor dibatalkan.">
          <textarea className="input min-h-[140px] py-3 font-mono text-sm" disabled={reading} placeholder={sample} value={csv}
            onChange={e => { setCsv(e.target.value); setErrors([]); }} />
        </Field>
        {errors.length > 0 && <ul role="alert" className="rounded-2xl bg-[#FDEDEC] text-[#8E2620] p-4 text-sm max-h-40 overflow-y-auto break-words">
          {errors.map((x, i) => <li key={i}>{x.row ? `Baris ${x.row} · ` : ''}{x.message}</li>)}
        </ul>}
      </FormSection>
    </FormDrawer>
  );
}
