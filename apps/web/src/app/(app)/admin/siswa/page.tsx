'use client';
import { SortableTable, useServerSort } from '@/components/sortable-table';
import { useState } from 'react';
import { del, patch, post, useApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Badge, Confirm, ErrorBox, Field, LoadingBlock, Modal, PageHeader, Pager, Select, useToast, Empty } from '@/components/ui';
import { CsvImport } from '@/components/csv-import';

export default function Siswa() {
  const toast = useToast();
  const { me } = useAuth();
  const isAdmin = me?.user.role === 'ADMIN';
  const [q, setQ] = useState(''); const [classId, setClassId] = useState(''); const [page, setPage] = useState(1);
  const order = useServerSort(setPage);
  const classes = useApi<any[]>('/academic/classes');
  const { data, error, loading, reload } = useApi<any>(`/students?q=${encodeURIComponent(q)}&classId=${classId}&page=${page}&pageSize=25${order.query}`);
  const [modal, setModal] = useState<null | 'new' | 'import'>(null);
  const [f, setF] = useState<any>({});
  const [sel, setSel] = useState<any>(null); // siswa yang kontaknya dikelola
  const [cf, setCf] = useState<any>({});
  const [confirm, setConfirm] = useState<{ text: string; run: () => Promise<any> } | null>(null);
  const [busy, setBusy] = useState(false);

  const current = sel && data?.items.find((s: any) => s.id === sel.id);

  async function create() {
    setBusy(true);
    try {
      const contacts = f.cphone ? [{ name: f.cname || 'Orang tua/wali', relation: f.crel || undefined, phone: f.cphone, isPrimary: true }] : undefined;
      await post('/students', { fullName: f.fullName, nis: f.nis || undefined, nisn: f.nisn || undefined, gender: f.gender || undefined, classId: f.classId || undefined, contacts });
      setModal(null); reload(); toast('Siswa ditambahkan');
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  async function addContact() {
    setBusy(true);
    try { await post(`/students/${sel.id}/contacts`, { name: cf.name, relation: cf.relation || undefined, phone: cf.phone, isPrimary: !!cf.isPrimary }); setCf({}); reload(); }
    catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  async function verify(c: any, verified: boolean, waConsent: boolean) {
    try { await post(`/contacts/${c.id}/verify`, { verified, waConsent }); reload(); toast('Status kontak diperbarui'); }
    catch (e: any) { toast(e.message, 'error'); }
  }

  return (
    <>
      <PageHeader title="Siswa" subtitle="Notifikasi hanya dikirim ke nomor yang sudah diverifikasi dan memiliki persetujuan."
        actions={isAdmin ? <><button className="btn-ghost" onClick={() => setModal('import')}>Impor CSV</button><button className="btn-primary" onClick={() => { setF({}); setModal('new'); }}>Tambah siswa</button></> : undefined} />
      <div className="flex flex-wrap gap-3 mb-4 no-print">
        <input className="input max-w-xs" placeholder="Cari nama atau NIS…" aria-label="Cari siswa" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <Select className="max-w-[200px]" label="Kelas" value={classId} onChange={(v) => { setClassId(v); setPage(1); }}><option value="">Semua kelas</option>{classes.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
      </div>
      {loading && !data && <LoadingBlock />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {!error && data && (
        <div className="card" aria-busy={loading}>
          {data.items.length === 0 ? <Empty title="Tidak ada siswa" /> : (
            <SortableTable rows={data.items} actions server={order} columns={[
              { key: 'fullName', label: 'Nama' },
              { key: 'nis', label: 'NIS' },
              { key: 'class', label: 'Kelas' },
              { key: 'contacts', label: 'Kontak orang tua' }
            ]}>
              {(s: any) => {
                const ok = s.contacts.some((c: any) => c.isVerified && c.waConsent);
                return (
                  <tr key={s.id}><td className="td font-semibold">{s.fullName}{s.status !== 'AKTIF' && <> <Badge>{s.status}</Badge></>}</td><td className="td">{s.nis ?? '-'}</td><td className="td">{s.class?.name ?? '-'}</td>
                    <td className="td">{s.contacts.length === 0 ? <Badge tone="red">Belum ada</Badge> : ok ? <Badge tone="green">Terverifikasi</Badge> : <Badge tone="amber">Belum diverifikasi</Badge>}</td>
                    <td className="td text-right"><div className="flex gap-3 justify-end text-sm font-bold"><button className="text-brand" onClick={() => setSel(s)}>Kontak</button>
                      {isAdmin && <button className="text-[#8E2620]" onClick={() => setConfirm({ text: `Arsipkan ${s.fullName}? Riwayat absensi dan nilai tetap tersimpan.`, run: () => del(`/students/${s.id}`) })}>Arsipkan</button>}</div></td></tr>);
              }}
            </SortableTable>
          )}
          <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
        </div>
      )}

      <Modal open={modal === 'new'} title="Tambah siswa" onClose={() => setModal(null)}>
        <div className="space-y-4">
          <Field label="Nama lengkap"><input className="input" value={f.fullName ?? ''} onChange={(e) => setF({ ...f, fullName: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="NIS"><input className="input" value={f.nis ?? ''} onChange={(e) => setF({ ...f, nis: e.target.value })} /></Field>
            <Field label="NISN"><input className="input" value={f.nisn ?? ''} onChange={(e) => setF({ ...f, nisn: e.target.value })} /></Field>
            <Field label="Jenis kelamin"><Select value={f.gender ?? ''} onChange={(v) => setF({ ...f, gender: v })}><option value="">-</option><option value="L">Laki-laki</option><option value="P">Perempuan</option></Select></Field>
            <Field label="Kelas"><Select value={f.classId ?? ''} onChange={(v) => setF({ ...f, classId: v })}><option value="">-</option>{classes.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          </div>
          <fieldset className="rounded-2xl border border-line p-3 space-y-3"><legend className="px-2 text-sm font-bold">Orang tua / wali (opsional)</legend>
            <Field label="Nama"><input className="input" value={f.cname ?? ''} onChange={(e) => setF({ ...f, cname: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3"><Field label="Hubungan"><input className="input" placeholder="Ibu" value={f.crel ?? ''} onChange={(e) => setF({ ...f, crel: e.target.value })} /></Field>
              <Field label="No. WhatsApp"><input className="input" inputMode="tel" placeholder="0812…" value={f.cphone ?? ''} onChange={(e) => setF({ ...f, cphone: e.target.value })} /></Field></div>
          </fieldset>
          <div className="text-right"><button className="btn-primary" disabled={busy || !f.fullName} onClick={create}>Simpan</button></div>
        </div>
      </Modal>

      <Modal open={modal === 'import'} title="Impor siswa dari CSV" onClose={() => setModal(null)} wide>
        <CsvImport endpoint="/students/import" columns="nis, nisn, nama, jk, kelas, nama_ortu, hp_ortu, hubungan" sample={'nis,nisn,nama,jk,kelas,nama_ortu,hp_ortu,hubungan\n1001,,Andi Saputra,L,8A,Ibu Andi,081234567890,Ibu'}
          onDone={(r) => { reload(); toast(r.note ?? 'Selesai'); setModal(null); }} />
      </Modal>

      <Modal open={!!sel} title={`Kontak · ${sel?.fullName ?? ''}`} onClose={() => setSel(null)} wide>
        <ul className="space-y-3 mb-5">
          {(current?.contacts ?? []).length === 0 && <li className="text-muted">Belum ada kontak.</li>}
          {(current?.contacts ?? []).map((c: any) => (
            <li key={c.id} className="rounded-2xl border border-line p-3">
              <div className="flex flex-wrap items-center justify-between gap-2"><div><span className="font-bold">{c.name}</span> <span className="text-muted text-sm">{c.relation ?? ''}</span><div className="font-mono text-sm">{c.phone}</div></div>
                <div className="flex gap-2">{c.isPrimary && <Badge tone="blue">Utama</Badge>}{c.isVerified ? <Badge tone="green">Terverifikasi</Badge> : <Badge tone="amber">Belum</Badge>}{c.waConsent && <Badge tone="green">Setuju WA</Badge>}</div></div>
              {isAdmin && <div className="flex flex-wrap gap-2 mt-3">
                {!c.isVerified || !c.waConsent ? <button className="btn-ghost !min-h-[40px]" onClick={() => verify(c, true, true)}>Tandai terverifikasi &amp; setuju WA</button> : <button className="btn-ghost !min-h-[40px]" onClick={() => verify(c, false, false)}>Cabut verifikasi</button>}
                <button className="btn-ghost !min-h-[40px] !text-[#8E2620]" onClick={async () => { try { await del(`/contacts/${c.id}`); reload(); } catch (e: any) { toast(e.message, 'error'); } }}>Hapus</button></div>}
            </li>))}
        </ul>
        {isAdmin && <fieldset className="rounded-2xl border border-line p-3 space-y-3"><legend className="px-2 text-sm font-bold">Tambah kontak</legend>
          <div className="grid sm:grid-cols-3 gap-3"><input className="input" placeholder="Nama" aria-label="Nama kontak" value={cf.name ?? ''} onChange={(e) => setCf({ ...cf, name: e.target.value })} /><input className="input" placeholder="Hubungan" aria-label="Hubungan" value={cf.relation ?? ''} onChange={(e) => setCf({ ...cf, relation: e.target.value })} /><input className="input" inputMode="tel" placeholder="No. WhatsApp" aria-label="Nomor WhatsApp" value={cf.phone ?? ''} onChange={(e) => setCf({ ...cf, phone: e.target.value })} /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="w-5 h-5" checked={!!cf.isPrimary} onChange={(e) => setCf({ ...cf, isPrimary: e.target.checked })} /> Kontak utama</label>
          <button className="btn-primary" disabled={busy || !cf.name || !cf.phone} onClick={addContact}>Tambah</button></fieldset>}
        <p className="text-xs text-muted mt-3">Verifikasi dilakukan admin setelah memastikan nomor benar dan orang tua menyetujui menerima pesan WhatsApp dari sekolah.</p>
      </Modal>
      <Confirm open={!!confirm} danger title="Konfirmasi" text={confirm?.text ?? ''} onClose={() => setConfirm(null)} onConfirm={async () => { try { await confirm!.run(); reload(); } catch (e: any) { toast(e.message, 'error'); } setConfirm(null); }} />
    </>
  );
}
