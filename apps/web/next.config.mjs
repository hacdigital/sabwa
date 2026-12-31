import path from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const rootEnv = path.join(here, '../../.env');
const local = existsSync(rootEnv) ? parseEnv(readFileSync(rootEnv, 'utf8')) : {};

/** @type {import('next').NextConfig} */
const API = process.env.API_INTERNAL_URL || 'http://localhost:4000';

const nextConfig = {
  // Hanya dua nama publik ini yang diteruskan ke bundel browser.
  env: {
    NEXT_PUBLIC_APP_NAME: (process.env.APP_NAME ?? local.APP_NAME ?? '').trim(),
    NEXT_PUBLIC_APP_FULL_NAME: (process.env.APP_FULL_NAME ?? local.APP_FULL_NAME ?? '').trim(),
  },
  output: 'standalone',
  // Monorepo: server.js standalone berada di apps/web/server.js
  outputFileTracingRoot: path.join(here, '../../'),
  poweredByHeader: false,
  // Browser hanya berbicara ke origin yang sama (/api/*) sehingga cookie sesi tidak lintas-situs.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API}/:path*` }];
  },
  async headers() {
    return [
      { source: '/(.*)', headers: [
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      ] },
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
    ];
  },
};
export default nextConfig;
