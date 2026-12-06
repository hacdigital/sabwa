'use client';
import { useState } from 'react';
import { ApiError, patch, useApi } from '@/lib/api';
import { ErrorBox, Field, LoadingBlock, Modal, PageHeader, Tabs, useToast } from '@/components/ui';
import { Panel } from '@/components/charts';
import { Icon } from '@/components/icons';
import { fmtDateTime } from '@/lib/format';
import { rp } from '@/components/platform/parts';

const ACTION: Record<string, string> = {
  CREATE_TENANT: 'Sekolah dibuat', UPDATE_TENANT: 'Profil sekolah diubah', ACTIVATE_TENANT: 'Sekolah diaktifkan', RENEW_TENANT: 'Diperpanjang 6 bulan', DEACTIVATE_TENANT: 'Sekolah dinonaktifkan',
  CREATE_USER: 'Akun dibuat', UPDATE_USER: 'Akun diubah', RESET_PASSWORD: 'Kata sandi diatur ulang', DELETE_USER: 'Akun dihapus', DOWNLOAD_SCHOOL_REPORT: 'Laporan diunduh',
  START_SUPPORT_SESSION: 'Masuk mode kelola sekolah', END_SUPPORT_SESSION: 'Keluar mode kelola sekolah', UPDATE_REGISTRATION: 'Pendaftar diperbarui', CREATE_PLAN: 'Paket dibuat', UPDATE_PLAN: 'Paket diubah',
};

export default function PengaturanPage() {
  const toast = useToast();
  const [tab, setTab] = useState('paket');
  const plans = useApi<any[]>(tab === 'paket' ? '/platform/plans' : null);
  const logs = useApi<any[]>(tab === 'log' ? '/platform/logs' : null);
  const [ed, setEd] = useState<any>(null);

  const save = async () => {
    try {
      await patch(`/platform/plans/${ed.id}`, { name: ed.name, priceIdr: +ed.priceIdr, maxStudents: +ed.maxStudents, maxUsers: +ed.maxUsers, waQuotaMonthly: +ed.waQuotaMonthly });
      toast('Paket diperbarui'); setEd(null); plans.reload();
    } catch (e) { toast(e instanceof ApiError ? e.message : 'Gagal', 'error'); }
  };

  return (
    <>
      <PageHeader title="Paket & log" subtitle="Batas kapasitas per paket dan jejak tindakan super admin." />
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'paket', label: 'Paket' }, { key: 'log', label: 'Log aktivitas' }]} />

      {tab === 'paket' && (plans.loading && !plans.data ? <LoadingBlock /> : plans.error ? <ErrorBox message={plans.error} onRetry={plans.reload} /> : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          {plans.data!.map((p) => (
            <Panel key={p.id} title={p.name} subtitle={p.code} icon="layers" action={<button className="btn-ghost !min-h-[38px] !px-3 !text-sm" onClick={() => setEd({ ...p })}><Icon name="pencil" size={16} />Ubah</button>}>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                {[['Harga acuan', rp(p.priceIdr)], ['Maks. siswa', p.maxStudents], ['Maks. pengguna', p.maxUsers], ['Kuota WA/bulan', p.waQuotaMonthly]].map(([k, v]) => <div key={k as string} className="rounded-2xl bg-canvas p-3"><dt className="text-xs text-muted font-semibold">{k}</dt><dd className="font-display text-lg font-extrabold">{v}</dd></div>)}
              </dl>
            </Panel>
          ))}
        </div>
      ))}

      {tab === 'log' && (logs.loading && !logs.data ? <LoadingBlock /> : logs.error ? <ErrorBox message={logs.error} onRetry={logs.reload} /> : (
        <Panel title="Aktivitas terbaru" subtitle="200 catatan terakhir" icon="list">
          <ul className="divide-y divide-line">
            {logs.data!.length === 0 && <li className="py-8 text-center text-muted">Belum ada catatan.</li>}
            {logs.data!.map((l) => (
              <li key={l.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div><div className="font-bold">{ACTION[l.action] ?? l.action}</div><div className="text-xs text-muted">{l.entity}{l.entityId ? ` · ${String(l.entityId).slice(0, 8)}` : ''}</div></div>
                <div className="text-sm text-muted">{fmtDateTime(l.createdAt)}</div>
              </li>
            ))}
          </ul>
        </Panel>
      ))}

      <Modal open={!!ed} title={`Ubah paket ${ed?.name ?? ''}`} onClose={() => setEd(null)}>
        {ed && <div className="space-y-4">
          <Field label="Nama paket"><input className="input" value={ed.name} onChange={(e) => setEd({ ...ed, name: e.target.value })} /></Field>
          <div className="grid sm:grid-cols-2 gap-4">
            {[['priceIdr', 'Harga acuan (Rp)'], ['maxStudents', 'Maks. siswa'], ['maxUsers', 'Maks. pengguna'], ['waQuotaMonthly', 'Kuota WA / bulan']].map(([k, l]) => <Field key={k} label={l}><input className="input" type="number" min={0} inputMode="numeric" value={ed[k]} onChange={(e) => setEd({ ...ed, [k]: e.target.value })} /></Field>)}
          </div>
          <div className="text-right"><button className="btn-primary" onClick={save}>Simpan</button></div>
        </div>}
      </Modal>
    </>
  );
}
