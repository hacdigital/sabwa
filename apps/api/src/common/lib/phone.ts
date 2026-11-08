/** Normalisasi nomor telepon Indonesia ke format E.164 (+62...). Mengembalikan null bila tidak valid. */
export function normalizeIdPhone(input: string | null | undefined): string | null {
  if (!input) return null;
  let s = String(input).trim().replace(/[\s\-().]/g, '');
  if (!/^\+?\d+$/.test(s)) return null;
  if (s.startsWith('+')) s = s.slice(1);
  if (s.startsWith('0')) s = '62' + s.slice(1);
  else if (s.startsWith('8')) s = '62' + s;
  if (!s.startsWith('62')) return null;
  // Nomor seluler Indonesia: 62 8xx, total 10-15 digit.
  if (!/^628\d{7,11}$/.test(s)) return null;
  return '+' + s;
}

/** Menyamarkan nomor untuk tampilan/log: +62812****345 */
export function maskPhone(e164: string | null | undefined): string {
  if (!e164) return '-';
  if (e164.length < 8) return '***';
  return e164.slice(0, 6) + '****' + e164.slice(-3);
}
