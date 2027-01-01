'use client';
import { SortableTable } from '@/components/sortable-table';
import { useState } from 'react';
import { post, patch, useApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Badge, Confirm, ErrorBox, Field, LoadingBlock, PageHeader, SecretDialog, useToast, Empty } from '@/components/ui';
import { FormDrawer, FormSection } from '@/components/form-drawer';
import { CsvImport } from '@/components/csv-import';

export default function Guru() {
  const toast = useToast();
  const { me } = useAuth();
  const isAdmin = me?.user.role === 'ADMIN';
  const [q, setQ] = useState('');
  const [inactive, setInactive] = useState(false);
  const { data, error, loading, reload } = useApi<any[]>(`/teachers?q=${encodeURIComponent(q)}&inactive=${inactive}`);
  const [modal, setModal] = useState<null | 'new' | 'import'>(null);
  const [edit, setEdit] = useState<any>(null);
  const [f, setF] = useState<any>({});
  const [secret, setSecret] = useState<{ label: string; value: string }[] | null>(null);
  const [confirm, setConfirm] = useState<{ title: string; text: string; run: () => Promise<any>; danger?: boolean } | null>(null);
  async function saveTeacher() {
    const fullName = f.fullName.trim();
    const data = { fullName, email: f.email.trim(), nip: f.nip?.trim() || (edit ? '' : undefined), phone: f.phone?.trim() || (edit ? '' : undefined) };
    if (edit) {
      await patch(`/teachers/${edit.id}`, data);
      toast('Data guru diperbarui');
    } else {
      const result = await post('/teachers', data);
      setSecret([{ label: 'Email', value: data.email }, { label: 'Kata sandi sementara', value: result.temporaryPassword }]);
    }
    closeForm(); reload();
  }
  function closeForm() {
    setModal(null); setEdit(null); setF({});
  }
  return (
    <>
      <PageHeader title="Guru" subtitle="Akun guru dibuat dengan kata sandi sementara yang wajib diganti saat pertama masuk."
        actions={isAdmin ? <><button className="btn-ghost" onClick={() => setModal('import')}>Impor CSV</button><button className="btn-primary" onClick={() => { setF({}); setModal('new'); }}>Tambah guru</button></> : undefined} />
      <div className="flex flex-wrap items-center gap-3 mb-4 no-print">
        <input className="input max-w-xs" placeholder="Cari nama atau email…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari guru" />
        <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={inactive} onChange={(e) => setInactive(e.target.checked)} className="w-5 h-5" /> Tampilkan nonaktif</label>
      </div>
      {loading && <LoadingBlock />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && (
        <div className="card">
          {data.length === 0 ? <Empty title="Belum ada guru" hint="Tambah satu per satu atau impor dari CSV." /> : (
            <SortableTable rows={data} actions columns={[
              { key: 'fullName', label: 'Nama' },
              { key: 'email', label: 'Email' },
              { key: 'nip', label: 'NIP' },
              { key: 'homeroomClass', label: 'Wali kelas' }
            ]}>
              {(t) => (
                <tr key={t.id}><td className="td font-semibold">{t.fullName} {!t.isActive && <Badge tone="red">Nonaktif</Badge>}</td><td className="td">{t.email}</td><td className="td">{t.nip ?? '-'}</td><td className="td">{t.homeroomClass ?? '-'}</td>
                  <td className="td text-right whitespace-nowrap">{isAdmin && <div className="flex gap-3 justify-end text-sm font-bold">
                    <button className="text-brand" onClick={() => { setEdit(t); setF({ fullName: t.fullName, email: t.email, nip: t.nip ?? '', phone: t.phone ?? '' }); }}>Ubah</button>
                    <button className="text-brand" onClick={() => setConfirm({ title: 'Atur ulang kata sandi?', text: `Kata sandi ${t.fullName} diganti dengan yang sementara dan semua sesi lama berhenti.`, run: async () => { const r = await post(`/users/${t.userId}/reset-password`); setSecret([{ label: 'Email', value: t.email }, { label: 'Kata sandi sementara', value: r.temporaryPassword }]); } })}>Atur ulang sandi</button>
                    <button className="text-[#8E2620]" onClick={() => setConfirm({ title: t.isActive ? 'Nonaktifkan akun?' : 'Aktifkan akun?', text: t.isActive ? `${t.fullName} tidak dapat masuk lagi. Riwayat absensi tetap tersimpan.` : `${t.fullName} dapat masuk kembali.`, danger: t.isActive, run: () => post(`/users/${t.userId}/${t.isActive ? 'deactivate' : 'activate'}`) })}>{t.isActive ? 'Nonaktifkan' : 'Aktifkan'}</button>
                  </div>}</td></tr>)}
            </SortableTable>
          )}
        </div>
      )}

      {isAdmin && (modal === 'new' || edit) && (
        <FormDrawer title={edit ? 'Ubah guru' : 'Tambah guru'} subtitle={edit?.fullName ?? 'Buat akun untuk guru di sekolah ini.'}
          onClose={closeForm} onSubmit={saveTeacher} validate submitLabel={edit ? 'Simpan perubahan' : 'Simpan'}>
          <FormSection title="Identitas guru" icon="user">
            <Field label="Nama lengkap"><input className="input" required name="fullName" minLength={2} maxLength={120} value={f.fullName ?? ''} onChange={e => setF({ ...f, fullName: e.target.value })} /></Field>
            <Field label="NIP (opsional)"><input className="input" maxLength={30} value={f.nip ?? ''} onChange={e => setF({ ...f, nip: e.target.value })} /></Field>
          </FormSection>
          <FormSection title="Akun dan kontak" icon="shield">
            <Field label="Email" hint="Digunakan untuk masuk ke SABWA."><input className="input" type="email" required name="email" maxLength={200} value={f.email ?? ''} onChange={e => setF({ ...f, email: e.target.value })} /></Field>
            <Field label="No. HP (opsional)"><input className="input" inputMode="tel" maxLength={30} value={f.phone ?? ''} onChange={e => setF({ ...f, phone: e.target.value })} /></Field>
            {!edit && <p className="rounded-2xl bg-brand-soft p-3 text-sm">Kata sandi sementara akan ditampilkan sekali setelah akun dibuat.</p>}
          </FormSection>
        </FormDrawer>
      )}
      {isAdmin && modal === 'import' && (
        <CsvImport title="Impor guru dari CSV" onClose={closeForm} endpoint="/teachers/import" columns="nama, email, nip (opsional), hp (opsional)" sample={'nama,email,nip,hp\nBudi Santoso,budi@sekolah.sch.id,1980,081234567890'}
          onDone={(r) => { reload(); if (r.accounts) setSecret(r.accounts.flatMap((a: any) => [{ label: a.email, value: a.temporaryPassword }])); setModal(null); }} />
      )}
      <SecretDialog open={!!secret} title="Kata sandi sementara" rows={secret ?? []} onClose={() => setSecret(null)} />
      <Confirm open={!!confirm} danger={confirm?.danger} title={confirm?.title ?? ''} text={confirm?.text ?? ''} onClose={() => setConfirm(null)}
        onConfirm={async () => { await confirm?.run(); setConfirm(null); reload(); }} />
    </>
  );
}
