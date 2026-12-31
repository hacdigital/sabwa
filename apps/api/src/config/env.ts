// Muat .env dari root repo (Node >= 20.12). Variabel yang sudah ada di lingkungan tidak ditimpa.
for (const f of ['.env', '../../.env']) { try { process.loadEnvFile(f); } catch { /* tidak ada */ } }
const required = (name: string, fallback?: string): string => {
  const v = process.env[name] ?? fallback;
  if (v === undefined || v === '') throw new Error(`Variabel lingkungan ${name} wajib diisi`);
  return v;
};
const bool = (v: string | undefined, d = false) => (v === undefined ? d : ['1', 'true', 'yes'].includes(v.toLowerCase()));

const nodeEnv = process.env.NODE_ENV ?? 'development';
const isProd = nodeEnv === 'production';

export const env = {
  nodeEnv,
  isProd,
  port: Number(process.env.API_PORT ?? process.env.PORT ?? 4000),
  webOrigin: required('WEB_ORIGIN', isProd ? undefined : 'http://localhost:3000'),
  databaseUrl: required('DATABASE_URL'),
  databaseUrlSystem: required('DATABASE_URL_SYSTEM'),
  jwtSecret: required('JWT_SECRET', isProd ? undefined : 'dev-only-secret-ganti-di-produksi-minimal-32-karakter'),
  sessionHours: Number(process.env.SESSION_HOURS ?? 8),
  cookieName: process.env.COOKIE_NAME ?? 'edu_session',
  cookieSecure: bool(process.env.COOKIE_SECURE, isProd),
  trustProxy: bool(process.env.TRUST_PROXY, false),
  appName: process.env.APP_NAME?.trim() || 'SABWA',
  wa: {
    provider: (process.env.WA_PROVIDER ?? 'mock') as 'mock' | 'meta',
    token: process.env.WA_ACCESS_TOKEN ?? '',
    phoneNumberId: process.env.WA_PHONE_NUMBER_ID ?? '',
    apiVersion: process.env.WA_API_VERSION ?? 'v21.0',
    appSecret: process.env.WA_APP_SECRET ?? '',
    verifyToken: process.env.WA_VERIFY_TOKEN ?? '',
    templateLanguage: process.env.WA_TEMPLATE_LANGUAGE ?? 'id',
    templateDaily: process.env.WA_TEMPLATE_DAILY ?? '',
    templateLesson: process.env.WA_TEMPLATE_LESSON ?? '',
    templateDigest: process.env.WA_TEMPLATE_DIGEST ?? '',
  },
  worker: {
    pollMs: Number(process.env.WORKER_POLL_MS ?? 15000),
    batchSize: Number(process.env.WORKER_BATCH_SIZE ?? 20),
    sendIntervalMs: Number(process.env.WA_SEND_INTERVAL_MS ?? 150),
    staleLockMinutes: Number(process.env.WORKER_STALE_LOCK_MINUTES ?? 10),
  },
};

/** Dipanggil saat boot: menolak konfigurasi yang tidak aman di produksi. */
export function assertEnv(): void {
  if (env.jwtSecret.length < 32) throw new Error('JWT_SECRET minimal 32 karakter');
  if (env.isProd) {
    if (env.jwtSecret.startsWith('dev-only')) throw new Error('JWT_SECRET produksi tidak boleh memakai nilai development');
    if (env.wa.provider === 'mock') throw new Error('WA_PROVIDER=mock tidak diizinkan di produksi');
    if (!env.cookieSecure) throw new Error('COOKIE_SECURE harus aktif di produksi (gunakan HTTPS)');
  }
  if (env.wa.provider === 'meta' && !env.wa.token) {
    throw new Error('WA_ACCESS_TOKEN wajib diisi untuk WA_PROVIDER=meta (ID nomor tiap sekolah diatur super admin)');
  }
}
