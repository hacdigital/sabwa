'use client';
import { useState } from 'react';
import { ApiError, del, patch, post, useApi } from '@/lib/api';
import { Badge, Confirm, ErrorBox, Field, LoadingBlock, Modal, useToast } from '@/components/ui';
import { Panel } from '@/components/charts';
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
  const [edit, setEdit] = useState<any>(null);
  const [contact, setContact] = useState<any>(null);
  const [rm, setRm] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try { await fn(); toast(ok); list.reload(); return true; }
    catch (e) { toast(e instanceof ApiError ? e.message : 'Gagal menyimpan', 'error'); return false; }
    finally { setBusy(false); }
  };

  const saveStudent = async () => {
    const f = edit;
    const ok = await run(async () => {
      if (f.id) {
        await patch(`${base}/students/${f.id}`, { fullName: f.fullName, nis: f.nis || undefined, nisn: f.nisn || undefined, gender: f.gender || undefined, status: f.status });
        if (f.classId && f.classId !== f.origClassId) await post(`${base}/students/${f.id}/class`, { classId: f.classId });
      } else {
        await post(`${base}/students`, { fullName: f.fullName, nis: f.nis || undefined, nisn: f.nisn || undefined, gender: f.gender || undefined, classId: f.classId || undefined,
          contacts: f.cName && f.cPhone ? [{ name: f.cName, relation: f.cRelation || undefined, phone: f.cPhone, isPrimary: true }] : undefined });
      }
    }, f.id ? 'Siswa diperbarui' : 'Siswa ditambahkan');
    if (ok) setEdit(null);
  };

  const saveContact = async () => {
    const c = contact;
    const ok = await run(async () => {
      if (c.id) await patch(`${base}/contacts/${c.id}`, { name: c.name, relation: c.relation || undefined, phone: c.phone, isPrimary: !!c.isPrimary });
      else await post(`${base}/students/${c.studentId}/contacts`, { name: c.name, relation: c.relation || undefined, phone: c.phone, isPrimary: !!c.isPrimary });
    }, 'Kontak tersimpan');
    if (ok) setContact(null);
  };

  const rows: any[] = list.data?.items ?? [];
  const pages = list.data ? Math.max(1, Math.ceil(list.data.total / list.data.pageSize)) : 1;

  return (
    <Panel title="Siswa" subtitle="Tambah, ubah, pindah kelas, hapus siswa dan kelola nomor orang tua untuk sekolah ini." icon="users"
      action={<button className="btn-primary !min-h-[42px]" onClick={() => setEdit({ status: 'AKTIF', classId: '' })}><Icon name="plus" size={17} />Tambah siswa</button>}>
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
                <button className="btn-ghost !min-h-[40px] !px-3 !text-sm" onClick={() => setEdit({ id: s.id, fullName: s.fullName, nis: s.nis ?? '', nisn: s.nisn ?? '', gender: s.gender ?? '', status: s.status, classId: s.class?.id ?? '', origClassId: s.class?.id ?? '' })}><Icon name="pencil" size={16} />Ubah</button>
                <button className="btn-ghost !min-h-[40px] !px-3 !text-sm" onClick={() => setContact({ studentId: s.id, studentName: s.fullName, isPrimary: s.contacts.length === 0 })}><Icon name="plus" size={16} />Orang tua</button>
                <button className="btn-ghost !min-h-[40px] !px-3 !text-sm !text-st-alpa" onClick={() => setRm(s)}><Icon name="x" size={16} />Hapus</button>
              </div>
            </div>
            {s.contacts.length > 0 && (
              <ul className="grid sm:grid-cols-2 gap-2">
                {s.contacts.map((c: any) => (
                  <li key={c.id} className="rounded-2xl bg-canvas border border-line p-2.5 text-sm flex items-center justify-between gap-2">
                    <div className="min-w-0"><div className="font-semibold truncate">{c.name}{c.relation ? ` (${c.relation})` : ''}{c.isPrimary && <span className="text-brand"> · utama</span>}</div><div className="text-muted">{c.phone}</div>
                      <div className="mt-1 flex gap-1.5">{c.isVerified ? <Badge tone="green">Terverifikasi</Badge> : <Badge tone="amber">Belum</Badge>}{c.waConsent && <Badge tone="blue">Setuju WA</Badge>}</div></div>
                    <div className="flex flex-col gap-1 shrink-0">
                      <button className="text-xs font-bold text-brand" onClick={() => run(() => post(`${base}/contacts/${c.id}/verify`, { verified: !c.isVerified, waConsent: !c.isVerified }), c.isVerified ? 'Verifikasi dicabut' : 'Kontak diverifikasi')}>{c.isVerified ? 'Cabut' : 'Verifikasi'}</button>
                      <button className="text-xs font-bold text-brand" onClick={() => setContact({ id: c.id, studentId: s.id, studentName: s.fullName, name: c.name, relation: c.relation ?? '', phone: c.phone, isPrimary: c.isPrimary })}>Ubah</button>
                      <button className="text-xs font-bold text-st-alpa" onClick={() => run(() => del(`${base}/contacts/${c.id}`), 'Kontak dihapus')}>Hapus</button>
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

      <Modal open={!!edit} title={edit?.id ? 'Ubah siswa' : 'Tambah siswa'} onClose={() => setEdit(null)}>
        {edit && <div className="space-y-4">
          <Field label="Nama lengkap"><input className="input" value={edit.fullName ?? ''} onChange={(e) => setEdit({ ...edit, fullName: e.target.value })} /></Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="NIS"><input className="input" value={edit.nis ?? ''} onChange={(e) => setEdit({ ...edit, nis: e.target.value })} /></Field>
            <Field label="NISN"><input className="input" value={edit.nisn ?? ''} onChange={(e) => setEdit({ ...edit, nisn: e.target.value })} /></Field>
            <Field label="Jenis kelamin"><select className="input" value={edit.gender ?? ''} onChange={(e) => setEdit({ ...edit, gender: e.target.value })}><option value="">-</option><option value="L">Laki-laki</option><option value="P">Perempuan</option></select></Field>
            <Field label="Kelas"><select className="input" value={edit.classId ?? ''} onChange={(e) => setEdit({ ...edit, classId: e.target.value })}><option value="">Belum ada kelas</option>{classes.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          </div>
          {edit.id && <Field label="Status"><select className="input" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>{['AKTIF', 'LULUS', 'PINDAH', 'NONAKTIF'].map((x) => <option key={x}>{x}</option>)}</select></Field>}
          {!edit.id && (
            <fieldset className="rounded-2xl border border-line p-3 space-y-3"><legend className="px-2 text-sm font-bold">Orang tua / wali (opsional)</legend>
              <div className="grid sm:grid-cols-3 gap-3">
                <input className="input" placeholder="Nama" value={edit.cName ?? ''} onChange={(e) => setEdit({ ...edit, cName: e.target.value })} aria-label="Nama orang tua" />
                <input className="input" placeholder="Hubungan" value={edit.cRelation ?? ''} onChange={(e) => setEdit({ ...edit, cRelation: e.target.value })} aria-label="Hubungan" />
                <input className="input" inputMode="tel" placeholder="No. WhatsApp" value={edit.cPhone ?? ''} onChange={(e) => setEdit({ ...edit, cPhone: e.target.value })} aria-label="Nomor WhatsApp orang tua" />
              </div></fieldset>)}
          <div className="text-right"><button className="btn-primary" disabled={busy || (edit.fullName ?? '').trim().length < 2} onClick={saveStudent}>{busy ? 'Menyimpan…' : 'Simpan'}</button></div>
        </div>}
      </Modal>

      <Modal open={!!contact} title={`${contact?.id ? 'Ubah' : 'Tambah'} orang tua · ${contact?.studentName ?? ''}`} onClose={() => setContact(null)}>
        {contact && <div className="space-y-4">
          <Field label="Nama"><input className="input" value={contact.name ?? ''} onChange={(e) => setContact({ ...contact, name: e.target.value })} /></Field>
          <Field label="Hubungan"><input className="input" placeholder="Ibu / Ayah / Wali" value={contact.relation ?? ''} onChange={(e) => setContact({ ...contact, relation: e.target.value })} /></Field>
          <Field label="Nomor WhatsApp" hint="Contoh 0812xxxx atau +62812xxxx"><input className="input" inputMode="tel" value={contact.phone ?? ''} onChange={(e) => setContact({ ...contact, phone: e.target.value })} /></Field>
          <label className="flex items-center gap-3"><input type="checkbox" className="w-5 h-5" checked={!!contact.isPrimary} onChange={(e) => setContact({ ...contact, isPrimary: e.target.checked })} /><span className="font-semibold">Kontak utama</span></label>
          <div className="text-right"><button className="btn-primary" disabled={busy || !contact.name || !contact.phone} onClick={saveContact}>{busy ? 'Menyimpan…' : 'Simpan'}</button></div>
        </div>}
      </Modal>

      <Confirm open={!!rm} danger title="Hapus siswa?" confirmLabel="Ya, hapus" text={`${rm?.fullName ?? ''} diarsipkan dan tidak muncul lagi di daftar absensi. Riwayat absensi dan nilai tetap tersimpan.`} onClose={() => setRm(null)}
        onConfirm={async () => { await run(() => del(`${base}/students/${rm.id}`), 'Siswa dihapus'); setRm(null); }} />
    </Panel>
  );
}
