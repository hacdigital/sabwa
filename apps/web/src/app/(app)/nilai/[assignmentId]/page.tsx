'use client';
import { SortableTable } from '@/components/sortable-table';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { del, post, put, useApi } from '@/lib/api';
import { Badge, Confirm, ErrorBox, Field, LoadingBlock, Modal, PageHeader, useToast } from '@/components/ui';

export default function GradeSheet() {
  const { assignmentId } = useParams<{ assignmentId: string }>();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<any>(`/grades/assignments/${assignmentId}`);
  const [edits, setEdits] = useState<Record<string, Record<string, string>>>({}); // catId -> studentId -> nilai
  const [newCat, setNewCat] = useState(false);
  const [form, setForm] = useState({ name: '', weight: '', maxScore: '100' });
  const [delCat, setDelCat] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { setEdits({}); }, [data]);
  const setScore = (cat: string, st: string, v: string) => setEdits((e) => ({ ...e, [cat]: { ...(e[cat] ?? {}), [st]: v } }));

  async function saveCat(catId: string) {
    const cat = data.categories.find((c: any) => c.id === catId);
    const rows = Object.entries(edits[catId] ?? {});
    for (const [, v] of rows) {
      if (v !== '' && (isNaN(Number(v)) || Number(v) < 0 || Number(v) > cat.maxScore)) return toast(`Nilai harus 0–${cat.maxScore}`, 'error');
    }
    setBusy(true);
    try {
      await put(`/grades/categories/${catId}/scores`, { scores: rows.map(([studentId, v]) => ({ studentId, score: v === '' ? null : Number(v) })) });
      toast('Nilai tersimpan'); reload();
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  async function addCat() {
    setBusy(true);
    try { await post(`/grades/assignments/${assignmentId}/categories`, { name: form.name, weight: Number(form.weight), maxScore: Number(form.maxScore) }); setNewCat(false); setForm({ name: '', weight: '', maxScore: '100' }); reload(); }
    catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }

  if (loading) return <LoadingBlock />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return null;
  const editable = data.editable;
  return (
    <>
      <div className="no-print mb-4"><Link href="/nilai" className="text-brand font-bold">← Kembali</Link></div>
      <PageHeader title={`${data.assignment.subject} · ${data.assignment.className}`} subtitle={`Pengampu: ${data.assignment.teacher}`}
        actions={editable ? <button className="btn-primary" onClick={() => setNewCat(true)}>Tambah komponen</button> : undefined} />
      <div className="mb-4"><Badge tone={data.weightsComplete ? 'green' : 'amber'}>Total bobot {data.weightsTotal}%{data.weightsComplete ? '' : ' — harus 100% agar nilai akhir terhitung'}</Badge></div>
      <div className="card">
        <SortableTable rows={data.students} columns={[
          { key: 'name', label: 'Nama' },
          ...data.categories.map((c: any) => ({
            key: c.id, label: c.name,
            value: (s: any) => {
              const score = edits[c.id]?.[s.id] ?? s.scores[c.id];
              return score == null || score === '' ? null : Number(score);
            },
            details: (
              <div className="pb-2">
                <div className="text-[11px] font-normal text-muted">bobot {c.weight}% · maks {c.maxScore}</div>
                {editable && (
                  <div className="flex gap-2 mt-1 no-print">
                    <button className="text-brand text-xs font-bold" disabled={busy || !edits[c.id]} onClick={() => saveCat(c.id)}>Simpan</button>
                    <button className="text-[#8E2620] text-xs font-bold" onClick={() => setDelCat(c)}>Hapus</button>
                  </div>
                )}
              </div>
            ),
          })),
          { key: 'final', label: 'Akhir' },
          { key: 'predicate', label: 'Predikat' }
        ]}>
          {(s: any) => (
            <tr key={s.id}><td className="td font-semibold">{s.name}</td>
              {data.categories.map((c: any) => (
                <td key={c.id} className="td">{editable
                  ? <input inputMode="decimal" className="input !min-h-[40px] !w-20 text-center" aria-label={`${c.name} ${s.name}`} value={edits[c.id]?.[s.id] ?? (s.scores[c.id] ?? '')} onChange={(e) => setScore(c.id, s.id, e.target.value)} />
                  : (s.scores[c.id] ?? '-')}</td>))}
              <td className="td font-bold">{s.final ?? '-'}</td><td className="td">{s.predicate ?? '-'}</td></tr>)}
        </SortableTable>
      </div>
      <Modal open={newCat} title="Komponen penilaian baru" onClose={() => setNewCat(false)}>
        <div className="space-y-4">
          <Field label="Nama komponen"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Contoh: Ulangan Harian 1" /></Field>
          <Field label="Bobot (%)" hint={`Sisa bobot: ${(100 - data.weightsTotal).toFixed(2)}%`}><input className="input" inputMode="decimal" value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} /></Field>
          <Field label="Nilai maksimum"><input className="input" inputMode="decimal" value={form.maxScore} onChange={(e) => setForm({ ...form, maxScore: e.target.value })} /></Field>
          <div className="text-right"><button className="btn-primary" disabled={busy || !form.name || !form.weight} onClick={addCat}>Simpan komponen</button></div>
        </div>
      </Modal>
      <Confirm open={!!delCat} danger title="Hapus komponen?" text={`Komponen “${delCat?.name}” beserta semua nilainya akan dihapus.`} confirmLabel="Hapus"
        onClose={() => setDelCat(null)} onConfirm={async () => { try { await del(`/grades/categories/${delCat.id}`); setDelCat(null); reload(); } catch (e: any) { toast(e.message, 'error'); } }} />
    </>
  );
}
