export const DEFAULT_TZ = 'Asia/Jakarta';

/** Tanggal 'YYYY-MM-DD' pada zona waktu tertentu. */
export function dateInTz(now: Date = new Date(), tz: string = DEFAULT_TZ): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function isValidDateStr(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00.000Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** String tanggal -> Date UTC tengah malam (untuk kolom DATE). */
export function toDbDate(s: string): Date {
  if (!isValidDateStr(s)) throw new Error('Format tanggal harus YYYY-MM-DD');
  return new Date(s + 'T00:00:00.000Z');
}

export function fromDbDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Format tampilan DD-MM-YYYY. */
export function formatDateId(s: string): string {
  const [y, m, d] = s.split('-');
  return `${d}-${m}-${y}`;
}

/** Hari dalam seminggu ISO: Senin=1 ... Minggu=7. */
export function isoWeekday(s: string): number {
  const d = new Date(s + 'T00:00:00.000Z').getUTCDay(); // 0=Minggu
  return d === 0 ? 7 : d;
}

export function parseHHmm(s: string): number {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(s);
  if (!m) throw new Error('Format jam harus HH:mm');
  return Number(m[1]) * 60 + Number(m[2]);
}

export function formatMinutes(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Selisih (menit) zona waktu terhadap UTC pada suatu instan. */
function tzOffsetMinutes(at: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return Math.round((asUtc - Math.floor(at.getTime() / 1000) * 1000) / 60000);
}

/** Instan UTC untuk 'YYYY-MM-DD' + 'HH:mm' pada zona waktu sekolah. */
export function zonedToUtc(dateStr: string, hhmm: string, tz: string = DEFAULT_TZ): Date {
  const mins = parseHHmm(hhmm);
  const [y, mo, d] = dateStr.split('-').map(Number);
  const guess = Date.UTC(y, mo - 1, d, Math.floor(mins / 60), mins % 60);
  let utc = guess - tzOffsetMinutes(new Date(guess), tz) * 60000;
  utc = guess - tzOffsetMinutes(new Date(utc), tz) * 60000; // koreksi pada batas DST
  return new Date(utc);
}

/**
 * Waktu kirim notifikasi: jam kirim pada tanggal absensi. Bila sudah lewat (absensi disimpan terlambat),
 * kirim setelah masa tenang agar koreksi cepat masih sempat membatalkan pesan.
 */
export function computeScheduledAt(forDate: string, sendTime: string, tz: string, now: Date, graceMinutes = 5): Date {
  const at = zonedToUtc(forDate, sendTime, tz);
  const earliest = new Date(now.getTime() + graceMinutes * 60000);
  return at.getTime() > earliest.getTime() ? at : earliest;
}

export function withinEditWindow(recordedAt: Date, windowHours: number, now: Date = new Date()): boolean {
  return now.getTime() - recordedAt.getTime() <= windowHours * 3600_000;
}
