/** Membuat/menyinkronkan HANYA akun super admin (tanpa data contoh). Aman untuk database sungguhan. */
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
for (const f of ['.env', '../../.env', '../../../.env']) { try { process.loadEnvFile(f); } catch { /* tidak ada */ } }
const url = process.env.DATABASE_URL_SYSTEM;
const email = (process.env.SUPERADMIN_EMAIL ?? '').trim().toLowerCase();
const password = process.env.SUPERADMIN_PASSWORD ?? '';
if (!url || !email || password.length < 10) { console.error('Isi DATABASE_URL_SYSTEM, SUPERADMIN_EMAIL, dan SUPERADMIN_PASSWORD (min. 10 karakter).'); process.exit(1); }
const db = new PrismaClient({ datasources: { db: { url } } });
(async () => {
  const hash = await bcrypt.hash(password, 12);
  const ex = await db.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } });
  if (ex) await db.user.update({ where: { id: ex.id }, data: { passwordHash: hash, isActive: true, deletedAt: null, mustChangePassword: false, role: 'PLATFORM_ADMIN', tenantId: null } });
  else await db.user.create({ data: { email, passwordHash: hash, fullName: 'Super Admin ' + (process.env.APP_NAME?.trim() || 'SABWA'), role: 'PLATFORM_ADMIN', mustChangePassword: false } });
  console.log(`Super admin siap: ${email}`);
})().catch((e) => { console.error(e.message); process.exit(1); }).finally(() => db.$disconnect());
