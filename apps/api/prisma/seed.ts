/**
 * Seed KHUSUS DEVELOPMENT. Menolak berjalan di produksi.
 * Membuat: akun pengelola platform, satu sekolah contoh lengkap dengan data sintetis.
 * Semua nomor telepon adalah nomor fiktif (belum terverifikasi); tidak ada pesan yang akan terkirim.
 */
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

if (process.env.NODE_ENV === 'production') { console.error('Seed ditolak: NODE_ENV=production'); process.exit(1); }
// Muat .env dari root repo (Node >= 20.12). Variabel yang sudah ada di lingkungan tidak ditimpa.
for (const f of ['.env', '../../.env', '../../../.env']) { try { process.loadEnvFile(f); } catch { /* tidak ada */ } }
const url = process.env.DATABASE_URL_SYSTEM;
if (!url) { console.error('DATABASE_URL_SYSTEM belum diatur'); process.exit(1); }
const db = new PrismaClient({ datasources: { db: { url } } });

const DEV_PASSWORD = process.env.SEED_PASSWORD ?? 'Demo12345!';
const d = (s: string) => new Date(s + 'T00:00:00.000Z');

async function main() {
  const hash = await bcrypt.hash(DEV_PASSWORD, 10);

  const existing = await db.tenant.findUnique({ where: { slug: 'smp-contoh' } });
  if (existing) { console.log('Data contoh sudah ada, seed dilewati.'); return; }

  const trial = await db.subscriptionPlan.findUnique({ where: { code: 'TRIAL' } });
  if (!trial) throw new Error('Paket TRIAL belum ada. Jalankan `prisma migrate deploy` terlebih dahulu.');

  await db.user.upsert({
    where: { id: '00000000-0000-4000-8000-000000000001' }, update: {},
    create: { id: '00000000-0000-4000-8000-000000000001', email: process.env.SEED_PLATFORM_EMAIL ?? 'platform@eduattend.test', passwordHash: hash, fullName: 'Pengelola Platform', role: 'PLATFORM_ADMIN' },
  });

  const t = await db.tenant.create({ data: { slug: 'smp-contoh', name: 'SMP Contoh Nusantara', address: 'Jl. Pendidikan No. 1', phone: '021-5550100', npsn: '00000000' } });
  await db.schoolSettings.create({ data: { tenantId: t.id } });
  await db.subscription.create({ data: { tenantId: t.id, planId: trial.id, status: 'TRIAL', trialEndsAt: new Date(Date.now() + 90 * 86400000) } });

  const mkUser = (email: string, fullName: string, role: 'ADMIN' | 'KEPSEK' | 'GURU') =>
    db.user.create({ data: { tenantId: t.id, email, passwordHash: hash, fullName, role } });
  await mkUser('admin@smp-contoh.test', 'Admin Sekolah', 'ADMIN');
  await mkUser('kepsek@smp-contoh.test', 'Drs. Hendra Kusuma', 'KEPSEK');

  const names = ['Ratna Wulandari, S.Pd.', 'Budi Santoso, S.Pd.', 'Siti Aminah, S.Si.', 'Agus Prasetyo, S.Pd.', 'Dewi Lestari, S.S.', 'Eko Nugroho, S.Or.'];
  const teachers: any[] = [];
  for (let i = 0; i < names.length; i++) {
    const u = await mkUser(`guru${i + 1}@smp-contoh.test`, names[i], 'GURU');
    teachers.push(await db.teacherProfile.create({ data: { tenantId: t.id, userId: u.id, nip: `1980010120100${i + 1}` } }));
  }

  const year = await db.academicYear.create({ data: { tenantId: t.id, name: '2026/2027', startDate: d('2026-07-13'), endDate: d('2027-06-26'), isActive: true } });
  const sem = await db.semester.create({ data: { tenantId: t.id, academicYearId: year.id, name: 'Ganjil', startDate: d('2026-07-13'), endDate: d('2027-01-09'), isActive: true } });
  await db.semester.create({ data: { tenantId: t.id, academicYearId: year.id, name: 'Genap', startDate: d('2027-01-11'), endDate: d('2027-06-26') } });
  await db.academicCalendar.create({ data: { tenantId: t.id, date: d('2026-12-25'), name: 'Hari Raya Natal' } });

  const classNames = ['7A', '7B', '8A', '8B', '9A'];
  const classes: any[] = [];
  for (const n of classNames) classes.push(await db.schoolClass.create({ data: { tenantId: t.id, academicYearId: year.id, name: n, gradeLevel: Number(n[0]) } }));

  const subjectDefs = [['MTK', 'Matematika'], ['IND', 'Bahasa Indonesia'], ['IPA', 'IPA'], ['ING', 'Bahasa Inggris'], ['IPS', 'IPS']];
  const subjects: any[] = [];
  for (const [code, name] of subjectDefs) subjects.push(await db.subject.create({ data: { tenantId: t.id, code, name } }));

  // Jadwal tanpa bentrok: guru ke-s mengajar mapel ke-s di kelas ke-c pada periode c (hari pertama) dan c+5 (hari kedua).
  for (let c = 0; c < classes.length; c++) {
    for (let s = 0; s < subjects.length; s++) {
      const a = await db.teachingAssignment.create({ data: { tenantId: t.id, teacherId: teachers[s].id, classId: classes[c].id, subjectId: subjects[s].id, semesterId: sem.id } });
      const slots = [{ day: s + 1, period: c }, { day: ((s + 2) % 5) + 1, period: c + 5 }];
      for (const sl of slots) {
        const start = 7 * 60 + sl.period * 45;
        await db.teachingSchedule.create({
          data: { tenantId: t.id, assignmentId: a.id, semesterId: sem.id, teacherId: teachers[s].id, classId: classes[c].id, subjectId: subjects[s].id, dayOfWeek: sl.day, startMin: start, endMin: start + 45, room: `R-${classes[c].name}` },
        });
      }
    }
  }

  // Wali kelas 8B = guru pertama (sesuai desain dasbor)
  await db.homeroomAssignment.create({ data: { tenantId: t.id, classId: classes[3].id, teacherId: teachers[0].id, academicYearId: year.id, validFrom: d('2026-07-13'), createdBy: (await db.user.findFirstOrThrow({ where: { email: 'admin@smp-contoh.test' } })).id } });
  await db.homeroomAssignment.create({ data: { tenantId: t.id, classId: classes[2].id, teacherId: teachers[1].id, academicYearId: year.id, validFrom: d('2026-07-13'), createdBy: (await db.user.findFirstOrThrow({ where: { email: 'admin@smp-contoh.test' } })).id } });

  const first = ['Aditya', 'Alya', 'Bagas', 'Citra', 'Dimas', 'Eka', 'Farhan', 'Gita', 'Hafizh', 'Indah', 'Jihan', 'Kevin'];
  const last = ['Pratama', 'Rahmawati', 'Saputra', 'Lestari', 'Nugroho', 'Wulandari', 'Maulana', 'Anjani', 'Ramadhan', 'Permata', 'Azzahra', 'Wijaya'];
  let seq = 0;
  for (const cls of classes) {
    for (let i = 0; i < first.length; i++) {
      seq++;
      const s = await db.studentProfile.create({
        data: { tenantId: t.id, nis: String(260000 + seq), fullName: `${first[i]} ${last[(i + seq) % last.length]}`, gender: i % 2 === 0 ? 'L' : 'P', entryYear: 2026 - (cls.gradeLevel - 7) },
      });
      await db.enrollment.create({ data: { tenantId: t.id, studentId: s.id, classId: cls.id, academicYearId: year.id, startedAt: d('2026-07-13') } });
      await db.parentContact.create({ data: { tenantId: t.id, studentId: s.id, name: `Orang tua ${first[i]}`, phoneE164: `+62855000${String(seq).padStart(5, '0')}`, isPrimary: true } });
    }
  }

  console.log('Seed selesai.');
  console.log(`Kata sandi semua akun contoh: ${DEV_PASSWORD}`);
  console.log('Akun: platform@eduattend.test | admin@smp-contoh.test | kepsek@smp-contoh.test | guru1@smp-contoh.test (wali kelas 8B) ... guru6@smp-contoh.test');
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => db.$disconnect());
