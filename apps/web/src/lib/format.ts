import type { CSSProperties } from 'react';
export const TZ = 'Asia/Jakarta';

/** 'YYYY-MM-DD' -> 'DD-MM-YYYY' */
export function fmtDate(s?: string | null): string {
  if (!s) return '-';
  const d = s.slice(0, 10).split('-');
  return d.length === 3 ? `${d[2]}-${d[1]}-${d[0]}` : s;
}

/** Tanggal singkat zona WIB, mis. "20 Nov 2026". Dipakai untuk masa layanan (timestamp, bukan tanggal murni). */
export function fmtDay(iso?: string | null): string {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString('id-ID', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' });
}

export function fmtDateTime(iso?: string | null): string {
  if (!iso) return '-';
  const f = new Intl.DateTimeFormat('id-ID', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso));
  const g = (t: string) => f.find((p) => p.type === t)?.value ?? '';
  return `${g('day')}-${g('month')}-${g('year')} ${g('hour')}:${g('minute')}`;
}

export function todayStr(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

export function monthStartStr(): string { return todayStr().slice(0, 8) + '01'; }

export function longDate(s: string): string {
  return new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(s + 'T00:00:00Z'));
}

export const DAYS = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

export type Status = 'HADIR' | 'SAKIT' | 'IZIN' | 'ALPA' | 'TERLAMBAT' | 'DINAS';
export const STATUS_LABEL: Record<string, string> = { HADIR: 'Hadir', SAKIT: 'Sakit', IZIN: 'Izin', ALPA: 'Alpa', TERLAMBAT: 'Terlambat', DINAS: 'Dinas' };
// Warna dibedakan juga lewat kecerahan, dan selalu disertai teks (tidak mengandalkan warna saja).
export const STATUS_STYLE: Record<string, { bg: string; fg: string }> = {
  HADIR: { bg: '#0E7C7B', fg: '#FFFFFF' }, SAKIT: { bg: '#2F5FD0', fg: '#FFFFFF' }, IZIN: { bg: '#F5A524', fg: '#3B2800' },
  ALPA: { bg: '#C23A32', fg: '#FFFFFF' }, TERLAMBAT: { bg: '#6B4F9E', fg: '#FFFFFF' }, DINAS: { bg: '#52686B', fg: '#FFFFFF' },
};
export const NOTIF_STATUS: Record<string, string> = { PENDING: 'Menunggu', PROCESSING: 'Diproses', SENT: 'Terkirim', DELIVERED: 'Diterima', FAILED: 'Gagal', CANCELLED: 'Dibatalkan' };
export const NOTIF_TYPE: Record<string, string> = { DAILY_ABSENCE: 'Absensi harian', LESSON_ABSENCE: 'Absensi mapel', DIGEST_ABSENCE: 'Ringkasan harian' };

export function minToHHmm(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
}

export function initials(name: string): string {
  const p = name.replace(/[,.].*$/, '').trim().split(/\s+/);
  return ((p[0]?.[0] ?? '') + (p[1]?.[0] ?? '')).toUpperCase();
}

/** Variabel CSS --i untuk jeda animasi berurutan. */
export const v = (i: number) => ({ '--i': i }) as CSSProperties;
