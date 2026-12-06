/**
 * Aturan masa layanan sekolah (per semester = 6 bulan).
 * - Aktivasi/perpanjangan menambah 6 bulan KALENDER (bukan 180 hari).
 * - Sistem tidak pernah menonaktifkan sekolah sendiri; fungsi di sini hanya menghitung status untuk tampilan dan pengingat.
 */
export const SEMESTER_MONTHS = 6;
const DAY = 86_400_000;

/** Menambah bulan kalender dengan penjepitan hari (31 Agt + 6 bln = 28/29 Feb, bukan 3 Mar). */
export function addMonths(d: Date, months: number): Date {
  const out = new Date(d.getTime());
  const day = out.getUTCDate();
  out.setUTCDate(1);
  out.setUTCMonth(out.getUTCMonth() + months);
  const last = new Date(Date.UTC(out.getUTCFullYear(), out.getUTCMonth() + 1, 0)).getUTCDate();
  out.setUTCDate(Math.min(day, last));
  return out;
}

export type BillingState =
  | 'MENUNGGU_AKTIVASI'   // belum pernah diaktifkan (baru mendaftar / baru dibuat)
  | 'AKTIF'               // layanan berjalan, jatuh tempo masih jauh
  | 'SEGERA_BERAKHIR'     // sisa <= 30 hari
  | 'JATUH_TEMPO'         // sudah lewat tempo, belum lewat sehari
  | 'PERLU_KONFIRMASI'    // lewat tempo lebih dari sehari: menunggu keputusan pengelola
  | 'NONAKTIF';           // dinonaktifkan pengelola

export const REMINDER_DAYS = [30, 14, 7] as const;

export function billingState(p: { isActive: boolean; hasPeriod: boolean; endsAt: Date | null }, now = new Date()): { state: BillingState; daysLeft: number | null; level: 'ok' | 'info' | 'warn' | 'danger' } {
  if (!p.hasPeriod) return { state: p.isActive ? 'AKTIF' : 'MENUNGGU_AKTIVASI', daysLeft: null, level: p.isActive ? 'ok' : 'info' };
  const end = p.endsAt;
  const daysLeft = end ? Math.ceil((end.getTime() - now.getTime()) / DAY) : null;
  if (!p.isActive) return { state: 'NONAKTIF', daysLeft, level: 'danger' };
  if (!end || daysLeft === null) return { state: 'AKTIF', daysLeft, level: 'ok' };
  const over = now.getTime() - end.getTime();
  if (over > DAY) return { state: 'PERLU_KONFIRMASI', daysLeft, level: 'danger' };
  if (over > 0) return { state: 'JATUH_TEMPO', daysLeft, level: 'danger' };
  if (daysLeft <= 7) return { state: 'SEGERA_BERAKHIR', daysLeft, level: 'danger' };
  if (daysLeft <= 14) return { state: 'SEGERA_BERAKHIR', daysLeft, level: 'warn' };
  if (daysLeft <= 30) return { state: 'SEGERA_BERAKHIR', daysLeft, level: 'info' };
  return { state: 'AKTIF', daysLeft, level: 'ok' };
}

/** Awal periode baru untuk perpanjangan: dari akhir periode berjalan bila belum lewat (tidak menghilangkan sisa hari), selain itu dari sekarang. */
export function renewalStart(currentEnd: Date | null, now = new Date()): Date {
  return currentEnd && currentEnd.getTime() > now.getTime() ? currentEnd : now;
}
