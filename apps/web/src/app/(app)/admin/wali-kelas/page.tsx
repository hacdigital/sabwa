'use client';
import { FormDrawer, FormSection } from '@/components/form-drawer';
import { SortableTable } from '@/components/sortable-table';
import { useState } from 'react';
import { post, useApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Badge, Confirm, ErrorBox, Field, LoadingBlock, PageHeader, Select, useToast } from '@/components/ui';
import { fmtDate } from '@/lib/format';

export default function WaliKelas() {
  const toast = useToast();
  const { me } = useAuth();
  const canEdit = me?.user.role === 'ADMIN' || me?.user.role === 'KEPSEK';
  const homerooms = useApi<any[]>('/homerooms');
  const suggestions = useApi<any[]>(canEdit ? '/homerooms/suggestions' : null);
  const classes = useApi<any[]>('/academic/classes');
  const teachers = useApi<any[]>('/teachers');
  const [modal, setModal] = useState(false);
  const [f, setF] = useState<any>({});
  const [end, setEnd] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const reload = () => { homerooms.reload(); suggestions.reload(); };
  const assign = async (classId: string, teacherId: string) => {
    await post('/homerooms', { classId, teacherId });
    setModal(false); reload(); toast('Wali kelas ditetapkan');
  };
  async function acceptSuggestion(classId: string, teacherId: string) {
    setBusy(true);
    try { await assign(classId, teacherId); }
    catch (e: any) { toast(e.message, 'error'); }
    finally { setBusy(false); }
  }
  const active = homerooms.data?.filter((h) => h.active) ?? [];
  const unassigned = suggestions.data?.filter((s) => !active.some((h) => h.class.id === s.class.id)) ?? [];
  return (
    <>
      <PageHeader title="Wali kelas" subtitle="Satu kelas punya satu wali aktif, dan satu guru hanya menjadi wali satu kelas per tahun ajaran."
        actions={canEdit ? <button className="btn-primary" onClick={() => { setF({}); setModal(true); }}>Tetapkan wali kelas</button> : undefined} />
      {homerooms.loading && <LoadingBlock />}
      {homerooms.error && <ErrorBox message={homerooms.error} onRetry={reload} />}
      <div className="card mb-6">
        <h2 className="font-extrabold text-lg mb-3">Wali kelas aktif</h2>
        <SortableTable rows={active} actions columns={[
          { key: 'class', label: 'Kelas', value: h => h.class.name },
          { key: 'teacher', label: 'Wali kelas', value: h => h.teacher.name },
          { key: 'validFrom', label: 'Sejak' }
        ]}>
          {(h) => <tr key={h.id}><td className="td font-semibold">{h.class.name}</td><td className="td">{h.teacher.name}</td><td className="td">{fmtDate(h.validFrom)}</td><td className="td text-right">{canEdit && <button className="text-[#8E2620] font-bold" onClick={() => setEnd(h)}>Akhiri</button>}</td></tr>}
        </SortableTable>
      </div>
      {canEdit && unassigned.length > 0 && (
        <div className="card">
          <h2 className="font-extrabold text-lg mb-1">Kelas belum punya wali</h2>
          <p className="text-sm text-muted mb-3">Saran berdasarkan jumlah jam mengajar di kelas tersebut. Penetapan tetap perlu Anda konfirmasi.</p>
          <ul className="space-y-2">{unassigned.map((s) => (
            <li key={s.class.id} className="flex flex-wrap items-center justify-between gap-3 border border-line rounded-2xl p-3">
              <div><div className="font-bold">{s.class.name}</div><div className="text-sm text-muted">{s.teacher ? `${s.teacher.name} — ${s.reason}` : s.reason}</div></div>
              {s.teacher ? <button className="btn-ghost !min-h-[40px]" disabled={busy} onClick={() => acceptSuggestion(s.class.id, s.teacher.id)}>Tetapkan {s.teacher.name.split(' ')[0]}</button> : <Badge tone="amber">Pilih manual</Badge>}
            </li>))}</ul>
        </div>
      )}
      {modal && <FormDrawer title="Tetapkan wali kelas" subtitle="Pilih guru yang akan mendampingi kelas ini."
        onClose={() => setModal(false)} onSubmit={() => assign(f.classId, f.teacherId)} disabled={!f.classId || !f.teacherId}>
        <FormSection title="Penugasan wali kelas" icon="users">
          <Field label="Kelas"><Select value={f.classId ?? ''} onChange={(v) => setF({ ...f, classId: v })}><option value="">Pilih…</option>{classes.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          <Field label="Guru"><Select value={f.teacherId ?? ''} onChange={(v) => setF({ ...f, teacherId: v })}><option value="">Pilih…</option>{teachers.data?.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}</Select></Field>
          <p className="text-xs text-muted">Bila kelas sudah punya wali, wali lama diakhiri otomatis.</p>
        </FormSection>
      </FormDrawer>}
      <Confirm open={!!end} danger title="Akhiri tugas wali kelas?" text={`${end?.teacher.name} tidak lagi menjadi wali kelas ${end?.class.name}. Absensi harian lama tetap tersimpan.`} onClose={() => setEnd(null)}
        onConfirm={async () => { await post(`/homerooms/${end.id}/end`); setEnd(null); reload(); }} />
    </>
  );
}
