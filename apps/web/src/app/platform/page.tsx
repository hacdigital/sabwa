'use client';
import { useState } from 'react';
import { patch, post, useApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Badge, ErrorBox, Field, LoadingBlock, Modal, PageHeader, SecretDialog, Select, StatCard, Tabs, TableWrap, useToast, Confirm } from '@/components/ui';
import { fmtDate, fmtDateTime } from '@/lib/format';

const rp = (n: number) => 'Rp ' + n.toLocaleString('id-ID');
const REG_STATUS = ['BARU', 'DIHUBUNGI', 'DEMO', 'AKTIF', 'DITOLAK'];
const slugify = (n: string) => n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50);
const SUB_STATUS = ['TRIAL', 'ACTIVE', 'PAST_DUE', 'SUSPENDED', 'CANCELLED', 'EXPIRED'];

export default function Platform() {
  const toast = useToast();
  const { me } = useAuth();
  const [tab, setTab] = useState('ringkas');
  const [q, setQ] = useState('');
  const overview = useApi<any>('/platform/overview');
  const tenants = useApi<any[]>(`/platform/tenants?q=${encodeURIComponent(q)}`);
  const plans = useApi<any[]>('/platform/plans');
  const logs = useApi<any[]>(tab === 'log' ? '/platform/logs' : null);
  const [regFilter, setRegFilter] = useState('');
  const regs = useApi<any[]>(tab === 'daftar' ? `/platform/registrations${regFilter ? `?status=${regFilter}` : ''}` : null);
  const [regSel, setRegSel] = useState<any>(null);
  const [modal, setModal] = useState<null | 'tenant' | 'sub' | 'plan' | 'pay'>(null);
  const [sel, setSel] = useState<any>(null);
  const [f, setF] = useState<any>({});
  const [secret, setSecret] = useState<{ label: string; value: string }[] | null>(null);
  const [toggle, setToggle] = useState<any>(null);
  const payments = useApi<any[]>(modal === 'pay' && sel ? `/platform/tenants/${sel.id}/payments` : null);
  const [busy, setBusy] = useState(false);
  const reload = () => { overview.reload(); tenants.reload(); plans.reload(); };

  if (me && me.user.role !== 'PLATFORM_ADMIN') return <div className="card">Halaman ini khusus pengelola platform.</div>;

  const run = async (fn: () => Promise<any>, ok = 'Tersimpan') => { setBusy(true); try { const r = await fn(); toast(ok); reload(); return r; } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); } };

  return (
    <>
      <PageHeader title="Dasbor platform" subtitle="Kelola sekolah, paket langganan, dan pembayaran manual."
        actions={<button className="btn-primary" onClick={() => { setF({ trialDays: 14, planCode: 'TRIAL' }); setModal('tenant'); }}>Tambah sekolah</button>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'ringkas', label: 'Ringkasan' }, { key: 'sekolah', label: 'Sekolah' }, { key: 'daftar', label: 'Pendaftar' }, { key: 'paket', label: 'Paket' }, { key: 'log', label: 'Log platform' }]} />
      {overview.error && <ErrorBox message={overview.error} onRetry={reload} />}

      {tab === 'ringkas' && (overview.loading ? <LoadingBlock /> : overview.data && (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Sekolah" value={overview.data.tenants.total} />
            <StatCard label="Sekolah aktif" value={overview.data.tenants.active} tone="blue" />
            <StatCard label="Antrean pesan" value={overview.data.system.queuePending} tone="amber" />
            <StatCard label="Gagal 24 jam" value={overview.data.system.failedLast24h} tone="red" />
          </div>
          <div className="grid lg:grid-cols-2 gap-6">
            <section className="card"><h2 className="font-extrabold text-lg mb-3">Langganan</h2><div className="flex flex-wrap gap-2">{Object.entries(overview.data.subscriptions).map(([k, v]) => <Badge key={k} tone={k === 'ACTIVE' ? 'green' : k === 'TRIAL' ? 'blue' : 'amber'}>{k}: {v as number}</Badge>)}</div>
              <p className="text-sm text-muted mt-3">Pesan WhatsApp terkirim bulan ini: <strong>{overview.data.system.whatsappSentThisMonth}</strong></p></section>
            <section className="card"><h2 className="font-extrabold text-lg mb-3">Segera berakhir (7 hari)</h2>
              {overview.data.expiringSoon.length === 0 ? <p className="text-muted">Tidak ada.</p> : <ul className="space-y-2 text-sm">{overview.data.expiringSoon.map((e: any) => <li key={e.tenantId} className="flex justify-between"><span className="font-semibold">{e.tenant}</span><span>{e.status} · {fmtDate(e.endsAt)}</span></li>)}</ul>}</section>
          </div>
        </div>
      ))}

      {tab === 'sekolah' && (
        <>
          <input className="input max-w-xs mb-4" placeholder="Cari sekolah…" aria-label="Cari sekolah" value={q} onChange={(e) => setQ(e.target.value)} />
          {tenants.loading && <LoadingBlock />}
          {tenants.error && <ErrorBox message={tenants.error} onRetry={tenants.reload} />}
          <div className="card"><TableWrap><thead><tr><th className="th">Sekolah</th><th className="th">Paket</th><th className="th">Status</th><th className="th">Pemakaian</th><th className="th"></th></tr></thead>
            <tbody>{tenants.data?.map((t) => (
              <tr key={t.id}><td className="td font-semibold">{t.name} {!t.isActive && <Badge tone="red">Nonaktif</Badge>}<div className="text-xs text-muted font-normal">{t.slug}</div></td>
                <td className="td">{t.subscription?.plan ?? '-'}</td><td className="td">{t.subscription ? <Badge tone={t.subscription.status === 'ACTIVE' ? 'green' : t.subscription.status === 'TRIAL' ? 'blue' : 'amber'}>{t.subscription.status}</Badge> : '-'}<div className="text-xs text-muted mt-1">s.d. {fmtDate(t.subscription?.currentPeriodEnd ?? t.subscription?.trialEndsAt)}</div></td>
                <td className="td text-sm">{t.usage.students} siswa · {t.usage.users} pengguna</td>
                <td className="td text-right"><div className="flex gap-3 justify-end text-sm font-bold whitespace-nowrap">
                  <button className="text-brand" onClick={() => { setSel(t); setF({ planCode: t.subscription?.planCode ?? 'STANDARD', status: 'ACTIVE', periodDays: 365 }); setModal('sub'); }}>Langganan</button>
                  <button className="text-brand" onClick={() => { setSel(t); setF({}); setModal('pay'); }}>Pembayaran</button>
                  <button className="text-[#8E2620]" onClick={() => setToggle(t)}>{t.isActive ? 'Nonaktifkan' : 'Aktifkan'}</button></div></td></tr>))}</tbody></TableWrap></div>
        </>
      )}

      {tab === 'daftar' && (
        <div className="space-y-4">
          <div className="card flex flex-wrap gap-2 items-center"><span className="font-bold text-sm">Status:</span>
            {['', ...REG_STATUS].map((x) => <button key={x || 'all'} className={`min-h-[40px] px-3 rounded-xl text-sm font-bold border-[1.5px] ${regFilter === x ? 'bg-brand-dark text-white border-brand-dark' : 'bg-white border-[#B9CFCC]'}`} onClick={() => setRegFilter(x)}>{x || 'Semua'}</button>)}</div>
          {regs.loading ? <LoadingBlock /> : regs.error ? <ErrorBox message={String(regs.error)} /> : (
            <div className="grid gap-3">{regs.data?.length === 0 && <div className="card text-muted">Belum ada pendaftar.</div>}
              {regs.data?.map((r) => (
                <div key={r.id} className="card !p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0"><p className="font-extrabold">{r.schoolName} <span className="text-xs text-muted font-semibold">· NPSN {r.npsn}</span></p>
                      <p className="text-sm text-muted">{r.city}, {r.province} · {r.studentCount} siswa · {r.teacherCount} guru</p>
                      <p className="text-sm mt-1"><b>{r.picName}</b> ({String(r.picPosition).replace('_', ' ').toLowerCase()}) · <a className="text-brand font-bold" href={`https://wa.me/${String(r.picWhatsapp).replace(/\D/g, '')}`} target="_blank" rel="noreferrer">{r.picWhatsapp}</a> · {r.picEmail}</p>
                      <p className="text-xs text-muted mt-1">{r.refCode} · {fmtDateTime(r.createdAt)}{r.wantDemo ? ' · minta demo' : ''}</p></div>
                    <div className="flex items-center gap-2"><Select label="Status" value={r.status} onChange={async (v) => { await run(() => patch(`/platform/registrations/${r.id}`, { status: v }), 'Status diperbarui'); regs.reload(); }}>{REG_STATUS.map((x) => <option key={x}>{x}</option>)}</Select></div>
                  </div>
                  {r.notes && <p className="text-sm mt-2 rounded-xl bg-canvas p-2.5">Catatan pendaftar: {r.notes}</p>}
                  <div className="flex flex-wrap gap-2 mt-3">
                    <button className="btn-ghost !min-h-[40px]" onClick={() => setRegSel({ ...r, draft: r.handledNote ?? '' })}>Catatan internal</button>
                    <button className="btn-primary !min-h-[40px]" onClick={() => { setF({ name: r.schoolName, slug: slugify(r.schoolName), adminName: r.picName, adminEmail: r.picEmail, trialDays: 14, planCode: 'TRIAL' }); setModal('tenant'); }}>Buat akun sekolah</button>
                  </div>
                </div>))}</div>)}
        </div>
      )}

      {tab === 'paket' && (
        <div className="card"><div className="flex justify-between mb-3"><h2 className="font-extrabold text-lg">Paket langganan</h2><button className="btn-primary !min-h-[44px]" onClick={() => { setF({ priceIdr: 0, maxStudents: 500, maxUsers: 50, waQuotaMonthly: 1000 }); setSel(null); setModal('plan'); }}>Tambah paket</button></div>
          <p className="text-sm text-muted mb-3">Harga dan kuota di bawah adalah nilai Anda sendiri. Paket bawaan berharga 0 sampai Anda mengaturnya.</p>
          <TableWrap><thead><tr><th className="th">Kode</th><th className="th">Nama</th><th className="th">Harga/bulan</th><th className="th">Siswa</th><th className="th">Pengguna</th><th className="th">Kuota WA</th><th className="th"></th></tr></thead>
            <tbody>{plans.data?.map((p) => <tr key={p.id}><td className="td">{p.code}</td><td className="td font-semibold">{p.name} {!p.isActive && <Badge>Nonaktif</Badge>}</td><td className="td">{rp(p.priceIdr)}</td><td className="td">{p.maxStudents}</td><td className="td">{p.maxUsers}</td><td className="td">{p.waQuotaMonthly}</td>
              <td className="td text-right"><button className="text-brand font-bold" onClick={() => { setSel(p); setF({ ...p }); setModal('plan'); }}>Ubah</button></td></tr>)}</tbody></TableWrap></div>
      )}

      {tab === 'log' && (logs.loading ? <LoadingBlock /> : <div className="card"><ul className="divide-y divide-line text-sm">{logs.data?.map((l: any) => <li key={l.id} className="py-2 flex justify-between gap-3"><span>{l.action} {l.entity}{l.tenantId ? '' : ''}</span><span className="text-muted">{fmtDateTime(l.createdAt)}</span></li>)}</ul></div>)}

      <Modal open={modal === 'tenant'} title="Tambah sekolah" onClose={() => setModal(null)}>
        <div className="space-y-4">
          <Field label="Nama sekolah"><input className="input" value={f.name ?? ''} onChange={(e) => setF({ ...f, name: e.target.value, slug: slugify(e.target.value) })} /></Field>
          <Field label="Slug (alamat singkat)" hint="Huruf kecil, angka, tanda hubung. Dibuat otomatis dari nama."><input className="input" value={f.slug ?? ''} onChange={(e) => setF({ ...f, slug: e.target.value })} /></Field>
          <Field label="Nama admin sekolah"><input className="input" value={f.adminName ?? ''} onChange={(e) => setF({ ...f, adminName: e.target.value })} /></Field>
          <Field label="Email admin"><input type="email" className="input" value={f.adminEmail ?? ''} onChange={(e) => setF({ ...f, adminEmail: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Paket"><Select value={f.planCode ?? ''} onChange={(v) => setF({ ...f, planCode: v })}>{plans.data?.filter((p) => p.isActive).map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}</Select></Field>
            <Field label="Masa percobaan (hari)"><input type="number" className="input" value={f.trialDays ?? ''} onChange={(e) => setF({ ...f, trialDays: e.target.value })} /></Field></div>
          <div className="text-right"><button className="btn-primary" disabled={busy || !f.name || !f.adminName || !f.adminEmail}
            onClick={async () => { const r = await run(() => post('/platform/tenants', { name: f.name, slug: f.slug || slugify(f.name), adminName: f.adminName, adminEmail: f.adminEmail, planCode: f.planCode, trialDays: Number(f.trialDays) || undefined }), 'Sekolah dibuat'); if (r) { setModal(null); setSecret([{ label: 'Email admin', value: f.adminEmail }, { label: 'Kata sandi sementara', value: r.temporaryPassword }]); } }}>Buat sekolah</button></div>
        </div>
      </Modal>

      <Modal open={modal === 'sub'} title={`Langganan · ${sel?.name ?? ''}`} onClose={() => setModal(null)}>
        <div className="space-y-4">
          <Field label="Paket"><Select value={f.planCode ?? ''} onChange={(v) => setF({ ...f, planCode: v })}>{plans.data?.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}</Select></Field>
          <Field label="Status"><Select value={f.status ?? ''} onChange={(v) => setF({ ...f, status: v })}>{SUB_STATUS.map((s) => <option key={s}>{s}</option>)}</Select></Field>
          <Field label="Periode (hari)" hint="Dipakai saat status ACTIVE."><input type="number" className="input" value={f.periodDays ?? ''} onChange={(e) => setF({ ...f, periodDays: e.target.value })} /></Field>
          <div className="text-right"><button className="btn-primary" disabled={busy} onClick={async () => { const r = await run(() => post(`/platform/tenants/${sel.id}/subscription`, { planCode: f.planCode, status: f.status, periodDays: Number(f.periodDays) || undefined })); if (r !== undefined) setModal(null); }}>Simpan</button></div>
        </div>
      </Modal>

      <Modal open={modal === 'plan'} title={sel ? `Ubah paket ${sel.code}` : 'Paket baru'} onClose={() => setModal(null)}>
        <div className="space-y-4">
          {!sel && <Field label="Kode"><input className="input" value={f.code ?? ''} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} /></Field>}
          <Field label="Nama"><input className="input" value={f.name ?? ''} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Harga/bulan (Rp)"><input type="number" className="input" value={f.priceIdr ?? ''} onChange={(e) => setF({ ...f, priceIdr: e.target.value })} /></Field>
            <Field label="Kuota WA/bulan"><input type="number" className="input" value={f.waQuotaMonthly ?? ''} onChange={(e) => setF({ ...f, waQuotaMonthly: e.target.value })} /></Field>
            <Field label="Maks. siswa"><input type="number" className="input" value={f.maxStudents ?? ''} onChange={(e) => setF({ ...f, maxStudents: e.target.value })} /></Field>
            <Field label="Maks. pengguna"><input type="number" className="input" value={f.maxUsers ?? ''} onChange={(e) => setF({ ...f, maxUsers: e.target.value })} /></Field></div>
          {sel && <label className="flex items-center gap-2"><input type="checkbox" className="w-5 h-5" checked={f.isActive !== false} onChange={(e) => setF({ ...f, isActive: e.target.checked })} /> Paket aktif</label>}
          <div className="text-right"><button className="btn-primary" disabled={busy || !f.name} onClick={async () => {
            const body = { name: f.name, priceIdr: Number(f.priceIdr), maxStudents: Number(f.maxStudents), maxUsers: Number(f.maxUsers), waQuotaMonthly: Number(f.waQuotaMonthly) };
            const r = await run(() => sel ? patch(`/platform/plans/${sel.id}`, { ...body, isActive: f.isActive !== false }) : post('/platform/plans', { code: f.code, ...body })); if (r !== undefined) setModal(null); }}>Simpan</button></div>
        </div>
      </Modal>

      <Modal open={modal === 'pay'} title={`Pembayaran · ${sel?.name ?? ''}`} onClose={() => setModal(null)} wide>
        <p className="text-sm text-muted mb-3">Pembayaran dicatat manual. Setelah dana diterima, tandai lunas untuk memperpanjang langganan.</p>
        <ul className="space-y-2 mb-5">{payments.data?.length === 0 && <li className="text-muted">Belum ada pembayaran.</li>}
          {payments.data?.map((p) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 border border-line rounded-2xl p-3"><div><div className="font-bold">{rp(p.amountIdr)}</div><div className="text-xs text-muted">{fmtDateTime(p.createdAt)} {p.providerRef ? `· ${p.providerRef}` : ''}</div></div>
            <div className="flex items-center gap-2"><Badge tone={p.status === 'PAID' ? 'green' : 'amber'}>{p.status}</Badge>{p.status !== 'PAID' && <button className="btn-ghost !min-h-[40px]" onClick={async () => { await run(() => post(`/platform/payments/${p.id}/mark-paid`, { periodDays: 30 }), 'Ditandai lunas, langganan diperpanjang 30 hari'); payments.reload(); }}>Tandai lunas (+30 hari)</button>}</div></li>)}</ul>
        <fieldset className="rounded-2xl border border-line p-3 space-y-3"><legend className="px-2 text-sm font-bold">Catat tagihan</legend>
          <div className="grid sm:grid-cols-2 gap-3"><input type="number" className="input" placeholder="Jumlah (Rp)" aria-label="Jumlah" value={f.amountIdr ?? ''} onChange={(e) => setF({ ...f, amountIdr: e.target.value })} /><input className="input" placeholder="Referensi (opsional)" aria-label="Referensi" value={f.ref ?? ''} onChange={(e) => setF({ ...f, ref: e.target.value })} /></div>
          <button className="btn-primary" disabled={busy || !f.amountIdr} onClick={async () => { await run(() => post(`/platform/tenants/${sel.id}/payments`, { amountIdr: Number(f.amountIdr), providerRef: f.ref || undefined })); setF({}); payments.reload(); }}>Catat</button></fieldset>
      </Modal>

      <Modal open={!!regSel} title={`Catatan · ${regSel?.schoolName ?? ''}`} onClose={() => setRegSel(null)}>
        <div className="space-y-4"><textarea className="input py-3 min-h-[120px]" maxLength={1000} value={regSel?.draft ?? ''} onChange={(e) => setRegSel({ ...regSel, draft: e.target.value })} aria-label="Catatan internal" />
          <div className="text-right"><button className="btn-primary" disabled={busy} onClick={async () => { const r = await run(() => patch(`/platform/registrations/${regSel.id}`, { handledNote: regSel.draft })); if (r !== undefined) { setRegSel(null); regs.reload(); } }}>Simpan</button></div></div>
      </Modal>

      <SecretDialog open={!!secret} title="Akun admin sekolah" rows={secret ?? []} onClose={() => setSecret(null)} />
      <Confirm open={!!toggle} danger={toggle?.isActive} title={toggle?.isActive ? 'Nonaktifkan sekolah?' : 'Aktifkan sekolah?'} text={toggle?.isActive ? `Seluruh pengguna ${toggle?.name} tidak dapat masuk sampai diaktifkan kembali. Data tidak dihapus.` : `Pengguna ${toggle?.name} dapat masuk kembali.`} onClose={() => setToggle(null)}
        onConfirm={async () => { await run(() => patch(`/platform/tenants/${toggle.id}/active`, { isActive: !toggle.isActive })); setToggle(null); }} />
    </>
  );
}
