// Menjalankan `prisma migrate deploy` memakai DATABASE_URL_MIGRATE (bukan role aplikasi). Lintas platform.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
try { process.loadEnvFile(path.join(root, '.env')); } catch { /* .env tidak ada: pakai variabel lingkungan */ }
const url = process.env.DATABASE_URL_MIGRATE;
if (!url) { console.error('DATABASE_URL_MIGRATE belum diatur di .env'); process.exit(1); }
const r = spawnSync('npx', ['prisma', 'migrate', 'deploy'], { cwd: path.join(root, 'apps/api'), stdio: 'inherit', shell: true, env: { ...process.env, DATABASE_URL: url } });
process.exit(r.status ?? 1);
