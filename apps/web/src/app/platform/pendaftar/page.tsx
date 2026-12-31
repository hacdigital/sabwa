'use client';
import { BRAND } from '@/lib/brand';
import Link from 'next/link';
import { useState } from 'react';
import { ApiError, patch, useApi } from '@/lib/api';
import { Badge, ErrorBox, LoadingBlock, Modal, PageHeader, useToast } from '@/components/ui';
import { Icon } from '@/components/icons';
import { NewSchoolModal } from '@/components/platform/new-school';
import { fmtDateTime } from '@/lib/format';

const STATUS = ['BARU', 'DIHUBUNGI', 'DEMO', 'AKTIF', 'DITOLAK'];
const TONE: Record<string, 'blue' | 'amber' | 'green' | 'red' | 'gray'> = { BARU: 'blue', DIHUBUNGI: 'amber', DEMO: 'amber', AKTIF: 'green', DITOLAK: 'gray' };
const LABEL: Record<string, string> = { BARU: 'Baru', DIHUBUNGI: 'Sudah dihubungi', DEMO: 'Demo', AKTIF: 'Aktif', DITOLAK: 'Ditolak' };
const LEVEL: Record<string, string> = { SD_MI: 'SD/MI', SMP_MTS: 'SMP/MTs', SMA_MA: 'SMA/MA', SMK: 'SMK', PONDOK: 'Pondok', LAINNYA: 'Lainnya' };
const slug = (n: string) => n.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50);
const wa = (p: string) => `https://wa.me/${String(p).replace(/\D/g, '')}`;

export default function PendaftarPage() {
  const toast = useToast();
  const [flt, setFlt] = useState('');
  const list = useApi<any[]>(`/platform/registrations${flt ? `?status=${flt}` : ''}`);
  const [note, setNote] = useState<any>(null);
  const [make, setMake] = useState<Record<string, string> | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const setStatus = async (id: string, status: string) => {
    try { await patch(`/platform/registrations/${id}`, { status }); toast('Status diperbarui'); list.reload(); } catch (e) { toast(e instanceof ApiError ? e.message : 'Gagal', 'error'); }
  };

  return (
    <>
      <PageHeader title="Pendaftar PIC" subtitle="Data dari formulir “Daftar PIC Sekolah”. Hubungi nomornya, tunggu pembayaran, lalu buat dan aktifkan sekolahnya." />
      <div className="card mb-5 flex flex-wrap gap-2 items-center">
        <span className="font-bold text-sm mr-1">Status:</span>
        {['', ...STATUS].map((x) => <button key={x || 'a'} onClick={() => setFlt(x)} aria-pressed={flt === x} className={`min-h-[40px] px-3.5 rounded-2xl text-sm font-bold border-[1.5px] ${flt === x ? 'bg-brand-dark text-white border-brand-dark' : 'bg-surface border-[#B9CFCC]'}`}>{x ? LABEL[x] : 'Semua'}</button>)}
      </div>

      {list.loading && !list.data ? <LoadingBlock /> : list.error ? <ErrorBox message={list.error} onRetry={list.reload} /> : (list.data ?? []).length === 0 ? <div className="card text-center text-muted py-10">Belum ada pendaftar.</div> : (
        <div className="grid gap-4">
          {list.data!.map((r) => (
            <article key={r.id} className="card !p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-extrabold">{r.schoolName} <Badge tone={TONE[r.status]}>{LABEL[r.status]}</Badge></h2>
                  <p className="text-sm text-muted">{LEVEL[r.schoolLevel] ?? r.schoolLevel} · NPSN {r.npsn} · {r.city}, {r.province}</p>
                  <p className="text-xs text-muted mt-0.5">{r.refCode} · {fmtDateTime(r.createdAt)}{r.wantDemo ? ' · minta demo' : ''}</p>
                </div>
                <select className="input !w-auto !min-h-[42px]" aria-label="Ubah status" value={r.status} onChange={(e) => setStatus(r.id, e.target.value)}>{STATUS.map((x) => <option key={x} value={x}>{LABEL[x]}</option>)}</select>
              </div>

              <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                <div className="rounded-2xl bg-canvas p-3"><div className="text-xs text-muted font-semibold">PIC</div><div className="font-bold">{r.picName}</div><div className="text-muted">{String(r.picPosition).replace(/_/g, ' ').toLowerCase()}</div></div>
                <a href={wa(r.picWhatsapp)} target="_blank" rel="noreferrer" className="rounded-2xl bg-brand-soft p-3 hover:bg-brand-tint transition"><div className="text-xs text-muted font-semibold flex items-center gap-1"><Icon name="chat" size={13} />WhatsApp PIC</div><div className="font-bold text-brand-dark">{r.picWhatsapp}</div><div className="text-xs text-muted">Waktu nyaman: {String(r.bestContactTime).replace(/_/g, ' ').toLowerCase()}</div></a>
                <div className="rounded-2xl bg-canvas p-3"><div className="text-xs text-muted font-semibold">Email PIC</div><div className="font-bold break-all">{r.picEmail}</div>{r.schoolPhone && <div className="text-muted">Telp. sekolah {r.schoolPhone}</div>}</div>
                <div className="rounded-2xl bg-canvas p-3"><div className="text-xs text-muted font-semibold">Skala</div><div className="font-bold">{r.studentCount} siswa · {r.teacherCount} guru</div><div className="text-muted">{r.classCount} kelas · {r.schoolDays} hari</div></div>
              </div>

              <button className="mt-3 text-sm font-bold text-brand inline-flex items-center gap-1" onClick={() => setOpen(open === r.id ? null : r.id)} aria-expanded={open === r.id}>{open === r.id ? 'Sembunyikan' : 'Lihat'} data lengkap<Icon name="chevron" size={15} className={open === r.id ? 'rotate-90' : ''} /></button>
              {open === r.id && (
                <dl className="mt-3 grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2 text-sm rise">
                  {[['Alamat', `${r.address}, ${r.district}, ${r.city}, ${r.province} ${r.postalCode}`], ['Status sekolah', `${r.ownership === 'NEGERI' ? 'Negeri' : 'Swasta'} · akreditasi ${r.accreditation}`], ['Email sekolah', r.schoolEmail], ['Situs', r.website], ['NIP PIC', r.picNip], ['No. alternatif', r.picPhoneAlt], ['Kepala sekolah', [r.principalName, r.principalPhone].filter(Boolean).join(' · ')], ['Cara absensi sekarang', r.attendanceMethod], ['WA sekolah', r.hasWaNumber], ['Orang tua pakai WA', r.parentWaEstimate], ['Fitur diminati', (r.interestedFeatures ?? []).join(', ')], ['Target mulai', r.startTarget], ['Preferensi demo', r.demoPreference], [`Mengenal ${BRAND.name} dari`, r.source], ['Catatan pendaftar', r.notes]].map(([k, v]) => <div key={k as string}><dt className="text-xs text-muted font-semibold">{k}</dt><dd className="font-semibold break-words">{(v as string) || '-'}</dd></div>)}
                </dl>
              )}
              {r.handledNote && <p className="mt-3 text-sm rounded-2xl bg-[#FFF3D6] text-[#6B4600] p-3"><b>Catatan Anda:</b> {r.handledNote}</p>}

              <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-line">
                <button className="btn-ghost !min-h-[40px] !px-3 !text-sm" onClick={() => setNote({ id: r.id, name: r.schoolName, draft: r.handledNote ?? '' })}><Icon name="pencil" size={16} />Catatan internal</button>
                {r.tenantId
                  ? <Link href={`/platform/sekolah/${r.tenantId}`} className="btn-primary !min-h-[40px] !px-3 !text-sm"><Icon name="school" size={16} />Buka sekolah</Link>
                  : <button className="btn-primary !min-h-[40px] !px-3 !text-sm" onClick={() => setMake({ registrationId: r.id, name: r.schoolName, slug: slug(r.schoolName), npsn: r.npsn, adminName: r.picName, adminEmail: r.picEmail, phone: r.schoolPhone ?? '', address: `${r.address}, ${r.district}, ${r.city}, ${r.province} ${r.postalCode}` })}><Icon name="plus" size={16} />Buat sekolah dari pendaftar ini</button>}
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal open={!!note} title={`Catatan · ${note?.name ?? ''}`} onClose={() => setNote(null)}>
        {note && <div className="space-y-4"><textarea className="input py-3 min-h-[120px]" maxLength={1000} value={note.draft} onChange={(e) => setNote({ ...note, draft: e.target.value })} aria-label="Catatan internal" placeholder="Mis. sudah ditelepon, janji bayar Jumat." />
          <div className="text-right"><button className="btn-primary" onClick={async () => { try { await patch(`/platform/registrations/${note.id}`, { handledNote: note.draft }); setNote(null); list.reload(); } catch (e) { toast(e instanceof ApiError ? e.message : 'Gagal', 'error'); } }}>Simpan</button></div></div>}
      </Modal>
      <NewSchoolModal open={!!make} preset={make ?? undefined} onClose={() => setMake(null)} onDone={list.reload} />
    </>
  );
}
