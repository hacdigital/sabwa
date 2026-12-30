'use client';
import { SortableTable, useServerSort } from '@/components/sortable-table';
import { useEffect, useState } from 'react';
import { post, put, useApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Badge, ErrorBox, Field, LoadingBlock, PageHeader, Pager, Select, Tabs, useToast, Empty } from '@/components/ui';
import { NOTIF_STATUS, NOTIF_TYPE, fmtDate, fmtDateTime } from '@/lib/format';

const tone = (s: string) => (s === 'FAILED' ? 'red' : s === 'SENT' || s === 'DELIVERED' ? 'green' : s === 'CANCELLED' ? 'gray' : 'amber') as any;

export default function Notifikasi() {
  const toast = useToast();
  const { me } = useAuth();
  const isAdmin = me?.user.role === 'ADMIN';
  const [tab, setTab] = useState('antrean');
  const [status, setStatus] = useState(''); const [followup, setFollowup] = useState(false); const [page, setPage] = useState(1);
  const order = useServerSort(setPage);
  const list = useApi<any>(`/notifications?status=${status}&followup=${followup}&page=${page}${order.query}`);
  const summary = useApi<any>('/notifications/summary');
  const templates = useApi<any>(isAdmin ? '/notifications/templates' : null);
  const [bodies, setBodies] = useState<Record<string, string>>({});
  const [phone, setPhone] = useState('');
  useEffect(() => { if (templates.data) setBodies(Object.fromEntries(templates.data.items.map((t: any) => [t.type, t.body]))); }, [templates.data]);
  const reload = () => { list.reload(); summary.reload(); };
  const act = async (path: string, ok: string) => { try { await post(path); toast(ok); reload(); } catch (e: any) { toast(e.message, 'error'); } };

  return (
    <>
      <PageHeader title="Notifikasi WhatsApp" subtitle="Pesan ke orang tua dikirim otomatis untuk siswa yang tercatat alpa." />
      {summary.data && <div className="flex flex-wrap gap-2 mb-5">{Object.entries(summary.data.byStatus).map(([k, v]) => <Badge key={k} tone={tone(k)}>{NOTIF_STATUS[k] ?? k}: {v as number}</Badge>)}{summary.data.followups > 0 && <Badge tone="red">Perlu tindak lanjut: {summary.data.followups}</Badge>}</div>}
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'antrean', label: 'Antrean & riwayat' }, ...(isAdmin ? [{ key: 'template', label: 'Template pesan' }, { key: 'uji', label: 'Uji kirim' }] : [])]} />

      {tab === 'antrean' && (
        <>
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <Select className="max-w-[200px]" label="Status" value={status} onChange={(v) => { setStatus(v); setPage(1); }}><option value="">Semua status</option>{Object.entries(NOTIF_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
            <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="w-5 h-5" checked={followup} onChange={(e) => { setFollowup(e.target.checked); setPage(1); }} /> Perlu tindak lanjut</label>
          </div>
          {list.loading && !list.data && <LoadingBlock />}
          {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
          {!list.error && list.data && <div className="card" aria-busy={list.loading}>{list.data.items.length === 0 ? <Empty title="Belum ada pesan" /> : (
            <SortableTable rows={list.data.items} actions server={order} columns={[
              { key: 'student', label: 'Siswa' },
              { key: 'type', label: 'Jenis' },
              { key: 'forDate', label: 'Tanggal' },
              { key: 'status', label: 'Status' },
              { key: 'sentAt', label: 'Dikirim' }
            ]}>
              {(n: any) => (
                <tr key={n.id}><td className="td font-semibold">{n.student.name}<div className="text-xs text-muted font-normal">{n.phone}</div></td><td className="td">{NOTIF_TYPE[n.type]}</td><td className="td">{fmtDate(n.forDate)}</td>
                  <td className="td"><Badge tone={tone(n.status)}>{NOTIF_STATUS[n.status]}</Badge>{n.followupNeeded && <div className="text-xs text-[#8E2620] mt-1">Status absensi berubah setelah pesan terkirim</div>}{n.lastError && <div className="text-xs text-muted mt-1">{n.lastError}</div>}</td>
                  <td className="td">{n.sentAt ? fmtDateTime(n.sentAt) : '-'}</td>
                  <td className="td text-right">{isAdmin && <div className="flex gap-3 justify-end text-sm font-bold">
                    {n.status === 'FAILED' && <button className="text-brand" onClick={() => act(`/notifications/${n.id}/retry`, 'Dijadwalkan ulang')}>Coba lagi</button>}
                    {n.status === 'PENDING' && <button className="text-[#8E2620]" onClick={() => act(`/notifications/${n.id}/cancel`, 'Dibatalkan')}>Batalkan</button>}
                    {n.followupNeeded && <button className="text-brand" onClick={() => act(`/notifications/${n.id}/followup-done`, 'Ditandai selesai')}>Selesai</button>}</div>}</td></tr>)}
            </SortableTable>)}
            <Pager page={list.data.page} pageSize={list.data.pageSize} total={list.data.total} onPage={setPage} /></div>}
        </>
      )}

      {tab === 'template' && templates.data && (
        <div className="space-y-5">
          <p className="text-sm text-muted">Variabel tersedia: {templates.data.variables.map((v: string) => <code key={v} className="mx-1 px-1.5 py-0.5 rounded bg-canvas">{`{{${v}}}`}</code>)}. Pesan wajib memuat <code>{'{{nama_siswa}}'}</code>. Untuk pesan yang dimulai sekolah, Meta mewajibkan template yang sudah disetujui; teks di sini adalah isi variabelnya.</p>
          {templates.data.items.map((t: any) => (
            <section key={t.type} className="card"><h2 className="font-extrabold mb-2">{NOTIF_TYPE[t.type]} {t.isDefault && <Badge>Bawaan</Badge>}</h2>
              <textarea className="input min-h-[170px]" aria-label={`Template ${NOTIF_TYPE[t.type]}`} value={bodies[t.type] ?? ''} onChange={(e) => setBodies({ ...bodies, [t.type]: e.target.value })} />
              <div className="text-right mt-3"><button className="btn-primary" onClick={async () => { try { await put('/notifications/templates', { type: t.type, body: bodies[t.type] }); toast('Template tersimpan'); templates.reload(); } catch (e: any) { toast(e.message, 'error'); } }}>Simpan</button></div></section>))}
        </div>
      )}

      {tab === 'uji' && (
        <section className="card max-w-md"><h2 className="font-extrabold mb-1">Uji kirim</h2><p className="text-sm text-muted mb-4">Kirim pesan percobaan ke nomor Anda untuk memastikan penyedia WhatsApp bekerja. Syarat sebelum notifikasi otomatis diaktifkan.</p>
          <Field label="Nomor WhatsApp"><input className="input" inputMode="tel" placeholder="0812…" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
          <button className="btn-primary mt-4" disabled={!phone} onClick={async () => { try { await post('/notifications/test', { phone }); toast('Pesan uji dikirim'); } catch (e: any) { toast(e.message, 'error'); } }}>Kirim uji</button></section>
      )}
    </>
  );
}
