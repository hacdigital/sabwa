import { createHmac, timingSafeEqual } from 'node:crypto';

/** Verifikasi header X-Hub-Signature-256 (format: sha256=<hex>) milik webhook WhatsApp Cloud API. */
export function verifyMetaSignature(rawBody: Buffer | string, header: string | undefined, appSecret: string): boolean {
  if (!header || !appSecret) return false;
  const expected = 'sha256=' + createHmac('sha256', appSecret).update(rawBody).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(header);
  return a.length === b.length && timingSafeEqual(a, b);
}
