'use client';
import { SortableTable, useServerSort } from '@/components/sortable-table';
import { useEffect, useState } from 'react';
import { del, post, useApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Badge, Confirm, Drawer, ErrorBox, LoadingBlock, PageHeader, Pager, Select, useToast, Empty } from '@/components/ui';
import { StudentDrawer, type EditableStudent } from '@/components/student-drawer';
import { ContactDrawer } from '@/components/contact-drawer';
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
  const [editing, setEditing] = useState<EditableStudent | null>(null);
  const [sel, setSel] = useState<any>(null); // siswa yang kontaknya dikelola
  const [addContact, setAddContact] = useState(false);
  const [contactError, setContactError] = useState('');
  const [confirm, setConfirm] = useState<{ text: string; run: () => Promise<any> } | null>(null);
  const [busy, setBusy] = useState(false);

  const current = sel && data?.items.find((s: any) => s.id === sel.id);

  // Siswa terakhir di halaman bisa keluar dari hasil pencarian atau filter kelas.
  useEffect(() => {
    if (page > 1 && data?.page === page && !data.items.length) setPage(Math.max(1, Math.ceil(data.total / data.pageSize)));
  }, [data, page]);

  async function verify(c: any, verified: boolean, waConsent: boolean) {
    setBusy(true); setContactError('');
    try { await post(`/contacts/${c.id}/verify`, { verified, waConsent }); await reload(); }
    catch (e: any) { setContactError(e.message); }
    finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader title="Siswa" subtitle="Notifikasi hanya dikirim ke nomor yang sudah diverifikasi dan memiliki persetujuan."
        actions={isAdmin ? <><button className="btn-ghost" onClick={() => setModal('import')}>Impor CSV</button><button className="btn-primary" onClick={() => setModal('new')}>Tambah siswa</button></> : undefined} />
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
                  <tr key={s.id}>
                    <td className="td font-semibold">
                      {s.fullName}{s.status !== 'AKTIF' && <> <Badge>{s.status}</Badge></>}
                    </td>
                    <td className="td">{s.nis ?? '-'}</td><td className="td">{s.class?.name ?? '-'}</td>
                    <td className="td">{s.contacts.length === 0 ? <Badge tone="red">Belum ada</Badge> : ok ? <Badge tone="green">Terverifikasi</Badge> : <Badge tone="amber">Belum diverifikasi</Badge>}</td>
                    <td className="td !py-1 text-right"><div className="flex flex-nowrap items-center gap-3 justify-end text-sm font-bold whitespace-nowrap [&>button]:min-h-10">
                      {isAdmin && <button className="text-brand" aria-label={`Ubah ${s.fullName}`} onClick={() => setEditing(s)}>Ubah</button>}
                      <button className="text-brand" onClick={() => { setContactError(''); setSel(s); }}>Kontak</button>
                      {isAdmin && <button className="text-[#8E2620]" onClick={() => setConfirm({ text: `Arsipkan ${s.fullName}? Riwayat absensi dan nilai tetap tersimpan.`, run: () => del(`/students/${s.id}`) })}>Arsipkan</button>}</div></td></tr>);
              }}
            </SortableTable>
          )}
          <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
        </div>
      )}

      {isAdmin && (editing || modal === 'new') && (
        <StudentDrawer student={editing ?? undefined} classes={classes} endpoint={editing ? `/students/${editing.id}` : '/students'}
          onClose={() => { setEditing(null); setModal(null); }}
          onSaved={() => { setEditing(null); setModal(null); reload(); toast(editing ? 'Data siswa diperbarui' : 'Siswa ditambahkan'); }} />
      )}
      {isAdmin && modal === 'import' && (
        <CsvImport title="Impor siswa dari CSV" onClose={() => setModal(null)} endpoint="/students/import" columns="nis, nisn, nama, jk, kelas, nama_ortu, hp_ortu, hubungan" sample={'nis,nisn,nama,jk,kelas,nama_ortu,hp_ortu,hubungan\n1001,,Andi Saputra,L,8A,Ibu Andi,081234567890,Ibu'}
          onDone={() => { reload(); setModal(null); }} />
      )}

      {sel && addContact && isAdmin && <ContactDrawer studentName={sel.fullName} primary={!current?.contacts.length}
        endpoint={`/students/${sel.id}/contacts`} onClose={() => setAddContact(false)}
        onSaved={() => { setAddContact(false); reload(); }} />}

      <Drawer open={!!sel && !addContact && !confirm} title="Kontak orang tua" subtitle={sel?.fullName}
        busy={busy} onClose={() => setSel(null)} footer={<div className="space-y-3">
          {contactError && <ErrorBox message={contactError} />}
          <div className="flex justify-end gap-3">
            <button className="btn-ghost" disabled={busy} onClick={() => setSel(null)}>Tutup</button>
            {isAdmin && <button className="btn-primary" disabled={busy} onClick={() => { setContactError(''); setAddContact(true); }}>Tambah kontak</button>}
          </div>
        </div>}>
        <ul className="space-y-3 mb-5">
          {(current?.contacts ?? []).length === 0 && <li className="text-muted">Belum ada kontak.</li>}
          {(current?.contacts ?? []).map((c: any) => (
            <li key={c.id} className="rounded-2xl border border-line break-words p-3">
              <div className="flex flex-wrap items-center justify-between gap-2"><div><span className="font-bold">{c.name}</span> <span className="text-muted text-sm">{c.relation ?? ''}</span><div className="font-mono text-sm">{c.phone}</div></div>
                <div className="flex flex-wrap gap-2">{c.isPrimary && <Badge tone="blue">Utama</Badge>}{c.isVerified ? <Badge tone="green">Terverifikasi</Badge> : <Badge tone="amber">Belum</Badge>}{c.waConsent && <Badge tone="green">Setuju WA</Badge>}</div></div>
              {isAdmin && <div className="flex flex-wrap gap-2 mt-3">
                {!c.isVerified || !c.waConsent ? <button className="btn-ghost !min-h-[40px]" disabled={busy} onClick={() => verify(c, true, true)}>Tandai terverifikasi &amp; setuju WA</button> : <button className="btn-ghost !min-h-[40px]" disabled={busy} onClick={() => verify(c, false, false)}>Cabut verifikasi</button>}
                <button className="btn-ghost !min-h-[40px] !text-[#8E2620]" disabled={busy} onClick={() => setConfirm({ text: `Hapus kontak ${c.name}?`, run: () => del(`/contacts/${c.id}`) })}>Hapus</button></div>}
            </li>))}
        </ul>
        <p className="text-xs text-muted">Verifikasi dilakukan setelah admin memastikan nomor benar dan orang tua menyetujui pesan WhatsApp dari sekolah.</p>
      </Drawer>
      <Confirm open={!!confirm} danger title="Konfirmasi" text={confirm?.text ?? ''} onClose={() => setConfirm(null)} onConfirm={async () => { await confirm?.run(); setConfirm(null); reload(); }} />
    </>
  );
}
