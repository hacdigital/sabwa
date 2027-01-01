'use client';
import { useEffect, useState } from 'react';
import { ApiError, del, post, useApi } from '@/lib/api';
import { Badge, Confirm, ErrorBox, LoadingBlock, useToast } from '@/components/ui';
import { Panel } from '@/components/charts';
import { StudentDrawer, type EditableStudent } from '@/components/student-drawer';
import { ContactDrawer } from '@/components/contact-drawer';
import { Icon } from '@/components/icons';

/** CRUD siswa + kontak orang tua untuk satu sekolah, dipakai super admin. */
export function StudentsTab({ tenantId }: { tenantId: string }) {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [classId, setClassId] = useState('');
  const [page, setPage] = useState(1);
  const base = `/platform/tenants/${tenantId}`;
  const list = useApi<any>(`${base}/students?page=${page}${q ? `&q=${encodeURIComponent(q)}` : ''}${classId ? `&classId=${classId}` : ''}`);
  const classes = useApi<any[]>(`${base}/classes`);
  const [editing, setEditing] = useState<EditableStudent | null>(null);
  const [creating, setCreating] = useState(false);
  const [contact, setContact] = useState<any>(null);
  const [rm, setRm] = useState<any>(null);
  const [removeContact, setRemoveContact] = useState<{ id: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try { await fn(); toast(ok); list.reload(); return true; }
    catch (e) { toast(e instanceof ApiError ? e.message : 'Gagal menyimpan', 'error'); return false; }
    finally { setBusy(false); }
  };

  const rows: any[] = list.data?.items ?? [];
  const pages = list.data ? Math.max(1, Math.ceil(list.data.total / list.data.pageSize)) : 1;

  useEffect(() => {
    if (list.data?.page === page && page > pages) setPage(pages);
  }, [list.data, page, pages]);

  return (
    <Panel title="Siswa" subtitle="Tambah, ubah, pindah kelas, hapus siswa dan kelola nomor orang tua untuk sekolah ini." icon="users"
      action={<button className="btn-primary !min-h-[42px]" onClick={() => setCreating(true)}><Icon name="plus" size={17} />Tambah siswa</button>}>
      <div className="flex flex-wrap gap-3 mb-4">
        <div className="relative flex-1 min-w-[200px]"><span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted"><Icon name="search" size={18} /></span>
          <input className="input !pl-11" type="search" placeholder="Cari nama, NIS, atau NISN…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Cari siswa" /></div>
        <select className="input !w-auto min-w-[160px]" value={classId} onChange={(e) => { setClassId(e.target.value); setPage(1); }} aria-label="Filter kelas">
          <option value="">Semua kelas</option>{classes.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      {list.loading && !list.data && <LoadingBlock />}
      {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      <ul className="divide-y divide-line">
        {list.data && rows.length === 0 && <li className="py-8 text-center text-muted">Tidak ada siswa.</li>}
        {rows.map((s) => (
          <li key={s.id} className="py-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-bold flex items-center gap-2 flex-wrap">{s.fullName}{s.class && <Badge tone="blue">{s.class.name}</Badge>}{s.status !== 'AKTIF' && <Badge tone="gray">{s.status}</Badge>}</div>
                <div className="text-xs text-muted">{[s.nis && `NIS ${s.nis}`, s.nisn && `NISN ${s.nisn}`, s.gender].filter(Boolean).join(' · ') || '—'}</div>
              </div>
              <div className="flex gap-2 flex-wrap">
                <button className="btn-ghost !min-h-[40px] !px-3 !text-sm" onClick={() => setEditing(s)}><Icon name="pencil" size={16} />Ubah</button>
                <button className="btn-ghost !min-h-[40px] !px-3 !text-sm" onClick={() => setContact({ studentId: s.id, studentName: s.fullName, isPrimary: s.contacts.length === 0 })}><Icon name="plus" size={16} />Orang tua</button>
                <button className="btn-ghost !min-h-[40px] !px-3 !text-sm !text-st-alpa" onClick={() => setRm(s)}><Icon name="x" size={16} />Hapus</button>
              </div>
            </div>
            {s.contacts.length > 0 && (
              <ul className="grid sm:grid-cols-2 gap-2">
                {s.contacts.map((c: any) => (
                  <li key={c.id} className="rounded-2xl bg-canvas border border-line p-2.5 text-sm flex items-center justify-between gap-2">
                    <div className="min-w-0"><div className="font-semibold truncate">{c.name}{c.relation ? ` (${c.relation})` : ''}{c.isPrimary && <span className="text-brand"> · utama</span>}</div><div className="text-muted">{c.phone}</div>
                      <div className="mt-1 flex flex-wrap gap-1.5">{c.isVerified ? <Badge tone="green">Terverifikasi</Badge> : <Badge tone="amber">Belum</Badge>}{c.waConsent && <Badge tone="blue">Setuju WA</Badge>}</div></div>
                    <div className="flex flex-col gap-1 shrink-0">
                      <button className="text-xs font-bold text-brand" disabled={busy} onClick={() => run(() => post(`${base}/contacts/${c.id}/verify`, { verified: !c.isVerified, waConsent: !c.isVerified }), c.isVerified ? 'Verifikasi dicabut' : 'Kontak diverifikasi')}>{c.isVerified ? 'Cabut' : 'Verifikasi'}</button>
                      <button className="text-xs font-bold text-brand" onClick={() => setContact({ id: c.id, studentId: s.id, studentName: s.fullName, name: c.name, relation: c.relation ?? '', phone: c.phone, isPrimary: c.isPrimary })}>Ubah</button>
                      <button className="text-xs font-bold text-st-alpa" disabled={busy} onClick={() => setRemoveContact(c)}>Hapus</button>
                    </div>
                  </li>))}
              </ul>
            )}
          </li>
        ))}
      </ul>
      {list.data && pages > 1 && (
        <div className="flex items-center justify-between mt-4"><button className="btn-ghost !min-h-[40px]" disabled={page <= 1} onClick={() => setPage(page - 1)}>Sebelumnya</button><span className="text-sm text-muted">Halaman {page} dari {pages} · {list.data.total} siswa</span><button className="btn-ghost !min-h-[40px]" disabled={page >= pages} onClick={() => setPage(page + 1)}>Berikutnya</button></div>
      )}

      {(creating || editing) && (
        <StudentDrawer student={editing ?? undefined} classes={classes} endpoint={editing ? `${base}/students/${editing.id}` : `${base}/students`}
          onClose={() => { setEditing(null); setCreating(false); }}
          onSaved={() => { setEditing(null); setCreating(false); list.reload(); toast(editing ? 'Data siswa diperbarui' : 'Siswa ditambahkan'); }} />
      )}
      {contact && <ContactDrawer studentName={contact.studentName} primary={contact.isPrimary}
        contact={contact.id ? contact : undefined}
        endpoint={contact.id ? `${base}/contacts/${contact.id}` : `${base}/students/${contact.studentId}/contacts`}
        onClose={() => setContact(null)} onSaved={() => { setContact(null); list.reload(); toast('Kontak tersimpan'); }} />}

      <Confirm open={!!removeContact} danger title="Hapus kontak?" confirmLabel="Ya, hapus"
        text={`Hapus kontak ${removeContact?.name ?? ''} dari daftar orang tua?`} onClose={() => setRemoveContact(null)}
        onConfirm={async () => {
          if (!removeContact) return;
          await del(`${base}/contacts/${removeContact.id}`);
          setRemoveContact(null); list.reload(); toast('Kontak dihapus');
        }} />
      <Confirm open={!!rm} danger title="Hapus siswa?" confirmLabel="Ya, hapus" text={`${rm?.fullName ?? ''} diarsipkan dan tidak muncul lagi di daftar absensi. Riwayat absensi dan nilai tetap tersimpan.`} onClose={() => setRm(null)}
        onConfirm={async () => { await del(`${base}/students/${rm.id}`); setRm(null); list.reload(); toast('Siswa diarsipkan'); }} />
    </Panel>
  );
}
