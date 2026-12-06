'use client';
import { useState } from 'react';
import { ApiError, post } from '@/lib/api';
import { Badge, Confirm, Field, useToast } from '@/components/ui';
import { Panel } from '@/components/charts';
import { fmtDateTime } from '@/lib/format';

const TONE: Record<string, 'green' | 'amber' | 'gray'> = { CONNECTED: 'green', PENDING: 'amber', NONE: 'gray' };
const LABEL: Record<string, string> = { CONNECTED: 'Tersambung', PENDING: 'Menunggu sambungan', NONE: 'Belum ada nomor' };

/** Sambungan WhatsApp per sekolah: nomor sekolah → Phone Number ID di WhatsApp Business Platform. */
export function WaPanel({ tenantId, wa, schoolPhone, onChanged }: { tenantId: string; wa: { status: string; phoneNumberId: string | null; connectedAt: string | null; provider: string }; schoolPhone: string | null; onChanged: () => void }) {
  const toast = useToast();
  const [phone, setPhone] = useState(schoolPhone ?? '');
  const [pid, setPid] = useState(wa.phoneNumberId ?? '');
  const [testTo, setTestTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [off, setOff] = useState(false);
  const mock = wa.provider !== 'meta';

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try { await fn(); toast(ok); onChanged(); }
    catch (e) { toast(e instanceof ApiError ? e.message : 'Gagal', 'error'); }
    finally { setBusy(false); }
  };

  return (
    <Panel title="WhatsApp sekolah" subtitle="Nomor sekolah yang dipakai untuk mengirim pesan ke orang tua." icon="chat">
      <div className="flex items-center gap-3 flex-wrap mb-4"><Badge tone={TONE[wa.status] ?? 'gray'}>{LABEL[wa.status] ?? wa.status}</Badge>
        <span className="text-sm text-muted">Mode: <b>{mock ? 'Uji coba (mock, tidak mengirim pesan sungguhan)' : 'WhatsApp Business Cloud API'}</b></span>
        {wa.connectedAt && <span className="text-sm text-muted">Tersambung {fmtDateTime(wa.connectedAt)}</span>}</div>
      {!mock && wa.status !== 'CONNECTED' && (
        <p className="text-sm rounded-2xl bg-brand-soft p-3 mb-4">Daftarkan nomor sekolah di Meta (WhatsApp Manager → Phone numbers → Add phone number; kode OTP dikirim ke nomor itu), lalu salin <b>Phone Number ID</b> ke kolom di bawah. Panduan lengkap ada di docs/WHATSAPP.md.</p>)}
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Nomor WhatsApp sekolah"><input className="input" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
        <Field label="Phone Number ID (Meta)" hint={mock ? 'Mode uji coba: boleh dikosongkan.' : 'Angka 8–20 digit dari WhatsApp Manager.'}><input className="input" inputMode="numeric" value={pid} onChange={(e) => setPid(e.target.value)} /></Field>
        <Field label="Uji kirim ke nomor (opsional)" hint="Pesan uji dikirim sebelum disambungkan."><input className="input" inputMode="tel" value={testTo} onChange={(e) => setTestTo(e.target.value)} /></Field>
      </div>
      <div className="flex flex-wrap gap-2 justify-end mt-4">
        {wa.status === 'CONNECTED' && <button className="btn-ghost text-st-alpa" disabled={busy} onClick={() => setOff(true)}>Putuskan</button>}
        <button className="btn-primary" disabled={busy || !phone} onClick={() => run(() => post(`/platform/tenants/${tenantId}/wa/connect`, { phone, phoneNumberId: pid || undefined, testTo: testTo || undefined }), 'WhatsApp sekolah tersambung')}>{busy ? 'Memproses…' : wa.status === 'CONNECTED' ? 'Simpan ulang' : 'Sambungkan'}</button>
      </div>
      <Confirm open={off} danger title="Putuskan WhatsApp sekolah?" confirmLabel="Ya, putuskan" text="Notifikasi otomatis sekolah ini dimatikan sampai disambungkan lagi." onClose={() => setOff(false)}
        onConfirm={async () => { await run(() => post(`/platform/tenants/${tenantId}/wa/disconnect`, {}), 'Sambungan diputus'); setOff(false); }} />
    </Panel>
  );
}
