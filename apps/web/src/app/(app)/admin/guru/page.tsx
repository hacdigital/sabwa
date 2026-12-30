'use client';
import { SortableTable } from '@/components/sortable-table';
import { useState } from 'react';
import { post, patch, useApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Badge, Confirm, ErrorBox, Field, LoadingBlock, Modal, PageHeader, SecretDialog, useToast, Empty } from '@/components/ui';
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
  const [busy, setBusy] = useState(false);

  async function create() {
    setBusy(true);
    try {
      const r = await post('/teachers', { fullName: f.fullName, email: f.email, nip: f.nip || undefined, phone: f.phone || undefined });
      setModal(null); setSecret([{ label: 'Email', value: f.email }, { label: 'Kata sandi sementara', value: r.temporaryPassword }]); reload();
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  async function saveEdit() {
    setBusy(true);
    try { await patch(`/teachers/${edit.id}`, { fullName: f.fullName, email: f.email, nip: f.nip ?? '', phone: f.phone ?? '' }); setEdit(null); reload(); toast('Tersimpan'); }
    catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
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

      <Modal open={modal === 'new'} title="Tambah guru" onClose={() => setModal(null)}>
        <div className="space-y-4">
          <Field label="Nama lengkap"><input className="input" value={f.fullName ?? ''} onChange={(e) => setF({ ...f, fullName: e.target.value })} /></Field>
          <Field label="Email"><input type="email" className="input" value={f.email ?? ''} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="NIP (opsional)"><input className="input" value={f.nip ?? ''} onChange={(e) => setF({ ...f, nip: e.target.value })} /></Field>
          <Field label="No. HP (opsional)"><input className="input" value={f.phone ?? ''} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <div className="text-right"><button className="btn-primary" disabled={busy || !f.fullName || !f.email} onClick={create}>Simpan</button></div>
        </div>
      </Modal>
      <Modal open={!!edit} title="Ubah guru" onClose={() => setEdit(null)}>
        <div className="space-y-4">
          <Field label="Nama lengkap"><input className="input" value={f.fullName ?? ''} onChange={(e) => setF({ ...f, fullName: e.target.value })} /></Field>
          <Field label="Email"><input type="email" className="input" value={f.email ?? ''} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="NIP"><input className="input" value={f.nip ?? ''} onChange={(e) => setF({ ...f, nip: e.target.value })} /></Field>
          <Field label="No. HP"><input className="input" value={f.phone ?? ''} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <div className="text-right"><button className="btn-primary" disabled={busy} onClick={saveEdit}>Simpan</button></div>
        </div>
      </Modal>
      <Modal open={modal === 'import'} title="Impor guru dari CSV" onClose={() => setModal(null)} wide>
        <CsvImport endpoint="/teachers/import" columns="nama, email, nip (opsional), hp (opsional)" sample={'nama,email,nip,hp\nBudi Santoso,budi@sekolah.sch.id,1980,081234567890'}
          onDone={(r) => { reload(); if (r.accounts) setSecret(r.accounts.flatMap((a: any) => [{ label: a.email, value: a.temporaryPassword }])); setModal(null); }} />
      </Modal>
      <SecretDialog open={!!secret} title="Kata sandi sementara" rows={secret ?? []} onClose={() => setSecret(null)} />
      <Confirm open={!!confirm} danger={confirm?.danger} title={confirm?.title ?? ''} text={confirm?.text ?? ''} onClose={() => setConfirm(null)}
        onConfirm={async () => { try { await confirm!.run(); reload(); } catch (e: any) { toast(e.message, 'error'); } setConfirm(null); }} />
    </>
  );
}
