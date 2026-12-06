// Mengosongkan SEMUA data di database development lalu mengisi ulang (4 sekolah contoh + super admin dari .env).
// Menolak berjalan bila NODE_ENV=production. Lintas platform (tanpa sintaks shell khusus).
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
if (process.env.NODE_ENV === 'production') { console.error('Ditolak: NODE_ENV=production'); process.exit(1); }
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
console.log('PERINGATAN: semua data di database development akan dihapus lalu diisi ulang.');
const r = spawnSync('npm', ['run', 'db:seed'], { cwd: root, stdio: 'inherit', shell: true, env: { ...process.env, SEED_RESET: '1' } });
process.exit(r.status ?? 1);
