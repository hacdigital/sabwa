'use client';
import { useState } from 'react';
import { FormDrawer, FormSection } from '@/components/form-drawer';
import { post } from '@/lib/api';
import { Badge, Confirm, Field, useToast } from '@/components/ui';
import { Panel } from '@/components/charts';
import { fmtDateTime } from '@/lib/format';

const TONE: Record<string, 'green' | 'amber' | 'gray'> = { CONNECTED: 'green', PENDING: 'amber', NONE: 'gray' };
const LABEL: Record<string, string> = { CONNECTED: 'Tersambung', PENDING: 'Menunggu sambungan', NONE: 'Belum ada nomor' };

/** Sambungan WhatsApp per sekolah: nomor sekolah → Phone Number ID di WhatsApp Business Platform. */
export function WaPanel({ tenantId, wa, schoolPhone, onChanged }: { tenantId: string; wa: { status: string; phoneNumberId: string | null; connectedAt: string | null; provider: string }; schoolPhone: string | null; onChanged: () => void }) {
  const toast = useToast();
  const [draft, setDraft] = useState<{ phone: string; pid: string; testTo: string } | null>(null);
  const [off, setOff] = useState(false);
  const mock = wa.provider !== 'meta';
  const connected = wa.status === 'CONNECTED';

  async function disconnect() {
    await post(`/platform/tenants/${tenantId}/wa/disconnect`, {});
    onChanged(); setOff(false); toast('Sambungan diputus');
  }

  return (
    <Panel title="WhatsApp sekolah" subtitle="Nomor sekolah yang dipakai untuk mengirim pesan ke orang tua." icon="chat">
      <div className="flex items-center gap-3 flex-wrap mb-4"><Badge tone={TONE[wa.status] ?? 'gray'}>{LABEL[wa.status] ?? wa.status}</Badge>
        <span className="text-sm text-muted">Mode: <b>{mock ? 'Uji coba (mock, tidak mengirim pesan sungguhan)' : 'WhatsApp Business Cloud API'}</b></span>
        {wa.connectedAt && <span className="text-sm text-muted">Tersambung {fmtDateTime(wa.connectedAt)}</span>}</div>
      <dl className="grid sm:grid-cols-2 gap-4 text-sm">
        <div><dt className="text-muted">Nomor WhatsApp sekolah</dt><dd className="font-semibold">{schoolPhone || '—'}</dd></div>
        <div><dt className="text-muted">Phone Number ID (Meta)</dt><dd className="font-semibold break-all">{wa.phoneNumberId || '—'}</dd></div>
      </dl>
      <div className="flex flex-wrap gap-2 justify-end mt-4">
        {connected && <button className="btn-ghost text-st-alpa" onClick={() => setOff(true)}>Putuskan</button>}
        <button className="btn-primary" onClick={() => setDraft({ phone: schoolPhone ?? '', pid: wa.phoneNumberId ?? '', testTo: '' })}>{connected ? 'Ubah' : 'Sambungkan'}</button>
      </div>
      {draft && <FormDrawer title={connected ? 'Ubah sambungan WhatsApp' : 'Sambungkan WhatsApp'} requireClick
        subtitle={mock ? 'Mode uji coba tanpa pengiriman pesan sungguhan.' : 'WhatsApp Business Cloud API'}
        onClose={() => setDraft(null)} disabled={!draft.phone.trim()} submitLabel={connected ? 'Simpan perubahan' : 'Sambungkan'}
        onSubmit={async () => {
          await post(`/platform/tenants/${tenantId}/wa/connect`, {
            phone: draft.phone, phoneNumberId: draft.pid || undefined, testTo: draft.testTo || undefined,
          });
          setDraft(null); toast('WhatsApp sekolah tersambung'); onChanged();
        }}>
        <FormSection title="Sambungan sekolah" icon="chat">
          {!mock && !connected && <p className="text-sm rounded-2xl bg-brand-soft p-3">Daftarkan nomor sekolah di WhatsApp Manager. Setelah verifikasi nomor, salin Phone Number ID ke kolom di bawah. Panduan lengkap ada di docs/WHATSAPP.md.</p>}
          <Field label="Nomor WhatsApp sekolah"><input className="input" inputMode="tel" value={draft.phone} onChange={e => setDraft({ ...draft, phone: e.target.value })} /></Field>
          <Field label="Phone Number ID (Meta)" hint={mock ? 'Boleh dikosongkan dalam mode uji coba.' : 'Angka 8–20 digit dari WhatsApp Manager.'}>
            <input className="input" inputMode="numeric" value={draft.pid} onChange={e => setDraft({ ...draft, pid: e.target.value })} />
          </Field>
          <Field label="Uji kirim ke nomor (opsional)" hint="Pesan uji dikirim sebelum disambungkan.">
            <input className="input" inputMode="tel" value={draft.testTo} onChange={e => setDraft({ ...draft, testTo: e.target.value })} />
          </Field>
        </FormSection>
      </FormDrawer>}
      <Confirm open={off} danger title="Putuskan WhatsApp sekolah?" confirmLabel="Ya, putuskan" text="Notifikasi otomatis sekolah ini dimatikan sampai disambungkan lagi." onClose={() => setOff(false)} onConfirm={disconnect} />
    </Panel>
  );
}
