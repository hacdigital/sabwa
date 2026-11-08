import { randomInt } from 'node:crypto';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

/** Kata sandi sementara acak (tanpa karakter yang mudah tertukar). */
export function generateTempPassword(length = 12): string {
  let out = '';
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  // pastikan mengandung huruf dan angka
  if (!/\d/.test(out)) out = out.slice(0, -1) + String(randomInt(2, 10));
  if (!/[A-Za-z]/.test(out)) out = 'K' + out.slice(1);
  return out;
}

export function passwordProblem(pw: string): string | null {
  if (pw.length < 10) return 'Kata sandi minimal 10 karakter';
  if (pw.length > 128) return 'Kata sandi terlalu panjang';
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Kata sandi harus mengandung huruf dan angka';
  return null;
}
