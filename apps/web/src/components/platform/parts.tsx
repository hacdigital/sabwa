'use client';
import { useState, type ReactNode } from 'react';
import { post, ApiError } from '@/lib/api';
import { fmtDay } from '@/lib/format';
import { Badge, Confirm, Drawer, ErrorBox, Field, useToast } from '@/components/ui';
import { Meter } from '@/components/charts';
import { Icon } from '@/components/icons';

export type State = 'AKTIF' | 'SEGERA_BERAKHIR' | 'JATUH_TEMPO' | 'PERLU_KONFIRMASI' | 'MENUNGGU_AKTIVASI' | 'NONAKTIF';
export interface SchoolRow {
  id: string;
  name: string;
  slug: string;
  npsn?: string | null;
  phone?: string | null;
  isActive: boolean;

  // Status koneksi WhatsApp sekolah
  waStatus?: 'CONNECTED' | 'PENDING' | 'DISCONNECTED' | null;

  state: State;
  level: 'ok' | 'info' | 'warn' | 'danger';
  daysLeft: number | null;

  serviceStart: string | null;
  serviceEnd: string | null;
  progress: number | null;
  activatedAt: string | null;
  renewals: number;

  usage: {
    users: number;
    teachers: number;
    students: number;
    classes: number;
  };

  pic?: {
    name: string;
    whatsapp: string;
    email: string;
  } | null;
}

export const STATE: Record<State, { label: string; tone: 'green' | 'amber' | 'red' | 'blue' | 'gray'; color: string }> = {
  AKTIF: { label: 'Aktif', tone: 'green', color: '#0E7C7B' },
  SEGERA_BERAKHIR: { label: 'Segera berakhir', tone: 'amber', color: '#E09100' },
  JATUH_TEMPO: { label: 'Jatuh tempo', tone: 'red', color: '#C23A32' },
  PERLU_KONFIRMASI: { label: 'Perlu konfirmasi', tone: 'red', color: '#C23A32' },
  MENUNGGU_AKTIVASI: { label: 'Menunggu aktivasi', tone: 'blue', color: '#2F5FD0' },
  NONAKTIF: { label: 'Nonaktif', tone: 'gray', color: '#7A8E91' },
};

export const rp = (n: number) => 'Rp ' + Math.round(n).toLocaleString('id-ID');
export const StateBadge = ({ state }: { state: State }) => <Badge tone={STATE[state].tone}>{STATE[state].label}</Badge>;

export function daysText(state: State, d: number | null): string {
  if (state === 'MENUNGGU_AKTIVASI') return 'Belum diaktifkan';
  if (d === null) return '-';
  if (d > 0) return `${d} hari lagi`;
  if (d === 0) return 'Berakhir hari ini';
  return `Lewat ${Math.abs(d)} hari`;
}

/** Bilah masa layanan: tanggal mulai-akhir, sisa hari, dan progres. */
export function ServiceMeter({ row }: { row: Pick<SchoolRow, 'state' | 'serviceStart' | 'serviceEnd' | 'daysLeft' | 'progress'> }) {
  if (!row.serviceEnd) return <span className="text-sm text-muted">{row.state === 'MENUNGGU_AKTIVASI' ? 'Menunggu pembayaran dan aktivasi' : '-'}</span>;
  return (
    <div className="min-w-[170px]">
      <div className="flex justify-between text-xs mb-1.5 gap-2"><span className="font-bold">{daysText(row.state, row.daysLeft)}</span><span className="text-muted">s.d. {fmtDay(row.serviceEnd)}</span></div>
      <Meter percent={row.progress ?? 0} color={STATE[row.state].color} />
    </div>
  );
}

/** Hitung estimasi tanggal berakhir 6 bulan kalender ke depan (selaras dengan backend addMonths). */
function addMonthsPreview(base: Date, months: number): Date {
  const o = new Date(base.getTime());
  const day = o.getUTCDate();
  o.setUTCDate(1);
  o.setUTCMonth(o.getUTCMonth() + months);
  o.setUTCDate(Math.min(day, new Date(Date.UTC(o.getUTCFullYear(), o.getUTCMonth() + 1, 0)).getUTCDate()));
  return o;
}

/** Tombol tindakan masa layanan. Aktivasi/perpanjangan memakai Drawer samping kanan; nonaktif tetap Confirm modal tengah. */
export function SchoolActions({ row, onChanged, big }: { row: Pick<SchoolRow, 'id' | 'name' | 'state'> & { serviceEnd?: string | null; waStatus?: SchoolRow['waStatus'] }; onChanged: () => void; big?: boolean }) {
  const toast = useToast();
  const [bill, setBill] = useState<null | 'activate' | 'renew'>(null);
  const [off, setOff] = useState(false);
  const [f, setF] = useState<{ amount: string; note: string }>({ amount: '', note: '' });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const sz = big ? '' : '!min-h-[40px] !px-3 !text-sm';

  const openBill = (kind: 'activate' | 'renew') => {
    setF({ amount: '', note: '' });
    setErr(null);
    setBill(kind);
  };
  const closeBill = () => {
    if (busy) return;
    setBill(null);
    setF({ amount: '', note: '' });
    setErr(null);
  };

  const run = async (fn: () => Promise<unknown>, ok: string, inline = false) => {
    setBusy(true);
    setErr(null);
    try {
      await fn();
      toast(ok);
      setBill(null);
      setOff(false);
      setF({ amount: '', note: '' });
      setErr(null);
      onChanged();
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : 'Gagal menyimpan. Coba lagi.';
      if (inline) setErr(msg);
      else toast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };
  const body = () => ({ amountIdr: f.amount ? Number(f.amount) : undefined, note: f.note.trim() || undefined });

  const s = row.state;
  const needsDecision = s === 'PERLU_KONFIRMASI' || s === 'JATUH_TEMPO';
  const now = new Date();
  const curEnd = row.serviceEnd ? new Date(row.serviceEnd) : null;
  const estStart = bill === 'renew' && curEnd && curEnd.getTime() > now.getTime() ? curEnd : now;
  const estEnd = bill ? addMonthsPreview(estStart, 6) : null;

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {(s === 'MENUNGGU_AKTIVASI' || s === 'NONAKTIF') && (
          <button type="button" className={`btn-primary ${sz}`} onClick={() => openBill('activate')}><Icon name="zap" size={17} />{s === 'NONAKTIF' ? 'Aktifkan kembali' : 'Aktifkan sekolah'}</button>
        )}
        {s !== 'MENUNGGU_AKTIVASI' && s !== 'NONAKTIF' && (<>
          <button type="button" className={`${needsDecision ? 'btn-primary' : 'btn-ghost'} ${sz}`} onClick={() => openBill('renew')}><Icon name="check" size={17} />Sudah aktivasi</button>
          <button type="button" className={`btn-danger ${sz}`} onClick={() => setOff(true)}><Icon name="x" size={17} />Nonaktifkan sekarang</button>
        </>)}
      </div>

      <Drawer
        open={bill !== null}
        busy={busy}
        title={bill === 'activate' ? `Aktifkan ${row.name}` : `Perpanjang ${row.name}`}
        subtitle={bill === 'activate' ? 'Aktivasi layanan 6 bulan kalender' : 'Perpanjangan masa layanan 6 bulan kalender'}
        onClose={closeBill}
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <button type="button" className="btn-ghost" disabled={busy} onClick={closeBill}>Batal</button>
            <button
              type="button"
              className="btn-primary"
              disabled={busy}
              onClick={() => run(
                () => post(`/platform/tenants/${row.id}/${bill === 'activate' ? 'activate' : 'renew'}`, body()),
                bill === 'activate' ? 'Sekolah diaktifkan, 6 bulan dihitung dari sekarang' : 'Diperpanjang 6 bulan',
                true,
              )}
            >
              {busy ? 'Menyimpan…' : bill === 'activate' ? 'Aktifkan sekarang' : 'Perpanjang 6 bulan'}
            </button>
          </div>
        }
      >
        <div className="space-y-5">
          {err && <ErrorBox message={err} />}

          <div className="rounded-2xl bg-canvas border border-line p-4 space-y-2.5 text-sm">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="font-bold truncate">{row.name}</span>
              <StateBadge state={s} />
            </div>
            {estEnd && (
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-line">
                <div>
                  <div className="text-xs text-muted font-semibold">Berakhir saat ini</div>
                  <div className="font-bold">{curEnd ? fmtDay(curEnd.toISOString()) : 'Belum aktif'}</div>
                </div>
                <div>
                  <div className="text-xs text-muted font-semibold">Estimasi berakhir baru</div>
                  <div className="font-bold text-brand-dark">{fmtDay(estEnd.toISOString())}</div>
                </div>
              </div>
            )}
            {row.waStatus && (
              <div className="pt-2 border-t border-line flex items-center justify-between gap-2">
                <span className="text-xs text-muted font-semibold">Status WhatsApp</span>
                <span className="text-xs font-bold">
                  {row.waStatus === 'CONNECTED' ? 'Tersambung' : row.waStatus === 'PENDING' ? 'Menunggu sambungan Meta' : 'Belum tersambung'}
                </span>
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-brand-soft p-3.5 text-sm text-brand-dark flex gap-2.5 leading-relaxed">
            <Icon name="clock" size={18} className="shrink-0 mt-0.5" />
            <span>
              {bill === 'activate'
                ? 'Hitungan 6 bulan dimulai sekarang saat tombol ditekan. Seluruh akun sekolah langsung bisa masuk.'
                : 'Masa layanan bertambah 6 bulan. Bila belum jatuh tempo, dihitung dari tanggal berakhir saat ini (sisa hari tidak hilang); bila sudah lewat, dihitung dari sekarang.'}
            </span>
          </div>

          <Field label="Nominal dibayar (Rp)" hint="Opsional. Dipakai untuk grafik pendapatan.">
            <input type="number" min={0} inputMode="numeric" className="input" disabled={busy} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} placeholder="Contoh: 2500000" />
          </Field>
          <Field label="Catatan" hint="Opsional, misalnya nomor referensi transfer.">
            <input className="input" maxLength={300} disabled={busy} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Contoh: Transfer BCA #12345" />
          </Field>
        </div>
      </Drawer>

      <Confirm open={off} danger title={`Nonaktifkan ${row.name}?`} confirmLabel="Ya, nonaktifkan"
        text="Berlaku seketika, meskipun masa layanan belum habis. Sekolah dan SEMUA penggunanya (admin, kepala sekolah, guru) langsung tidak bisa masuk, dan pesan WhatsApp ke orang tua dihentikan. Data tidak dihapus dan bisa diaktifkan kembali kapan saja."
        onClose={() => setOff(false)} onConfirm={() => run(() => post(`/platform/tenants/${row.id}/deactivate`, { note: 'Dinonaktifkan oleh pengelola' }), 'Sekolah dinonaktifkan')} />
    </>
  );
}

export function Stat({ icon, label, value, children }: { icon: string; label: string; value: ReactNode; children?: ReactNode }) {
  return (
    <div className="rounded-2xl bg-canvas border border-line p-3.5 flex items-center gap-3">
      <span className="w-10 h-10 rounded-xl bg-brand-tint text-brand-dark flex items-center justify-center shrink-0"><Icon name={icon} size={19} /></span>
      <div className="min-w-0"><div className="text-xs text-muted font-semibold">{label}</div><div className="font-display text-xl font-extrabold leading-tight tabular-nums">{value}</div>{children}</div>
    </div>
  );
}
