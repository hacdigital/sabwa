/**
 * Seed KHUSUS DEVELOPMENT. Menolak berjalan di produksi.
 * Membuat: akun super admin (dari .env), 4 sekolah contoh lengkap, dan beberapa pendaftar PIC contoh.
 * Tiap sekolah: 1 admin, 1 kepsek, 10 guru, 15 kelas x 20 siswa, jadwal tanpa bentrok, absensi, dan nilai.
 * Semua nama, nomor telepon, dan email adalah fiktif (domain .test); tidak ada pesan yang akan terkirim.
 * Untuk membangun ulang dari nol: `npm run db:reset-seed` (menghapus SEMUA data di database development!).
 */
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';

if (process.env.NODE_ENV === 'production') { console.error('Seed ditolak: NODE_ENV=production'); process.exit(1); }
for (const f of ['.env', '../../.env', '../../../.env']) { try { process.loadEnvFile(f); } catch { /* tidak ada */ } }
const url = process.env.DATABASE_URL_SYSTEM;
if (!url) { console.error('DATABASE_URL_SYSTEM belum diatur'); process.exit(1); }
const SUPER_EMAIL = (process.env.SUPERADMIN_EMAIL ?? '').trim().toLowerCase();
const SUPER_PASSWORD = process.env.SUPERADMIN_PASSWORD ?? '';
if (!SUPER_EMAIL || !SUPER_PASSWORD) {
  console.error('SUPERADMIN_EMAIL dan SUPERADMIN_PASSWORD belum diisi di file .env (lihat .env.example).');
  process.exit(1);
}
const db = new PrismaClient({ datasources: { db: { url } } });

const DEV_PASSWORD = process.env.SEED_PASSWORD ?? 'Demo12345!';
const DAY = 86_400_000;
const ymd = (d: Date) => d.toISOString().slice(0, 10);
const D = (s: string) => new Date(s + 'T00:00:00.000Z');
const chunks = <T,>(a: T[], n: number) => { const o: T[][] = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };
function addMonths(d: Date, m: number) { // sama dengan common/lib/service-period.ts
  const o = new Date(d.getTime()); const day = o.getUTCDate(); o.setUTCDate(1); o.setUTCMonth(o.getUTCMonth() + m);
  o.setUTCDate(Math.min(day, new Date(Date.UTC(o.getUTCFullYear(), o.getUTCMonth() + 1, 0)).getUTCDate())); return o;
}
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const FIRST = ['Aditya', 'Alya', 'Bagas', 'Citra', 'Dimas', 'Eka', 'Farhan', 'Gita', 'Hafizh', 'Indah', 'Jihan', 'Kevin', 'Lutfi', 'Maya', 'Naufal', 'Olivia', 'Putra', 'Qori', 'Rafi', 'Salsa', 'Taufik', 'Umar', 'Vina', 'Wahyu', 'Xena', 'Yusuf', 'Zahra', 'Rizky', 'Nabila', 'Fajar'];
const LAST = ['Pratama', 'Rahmawati', 'Saputra', 'Lestari', 'Nugroho', 'Wulandari', 'Maulana', 'Anjani', 'Ramadhan', 'Permata', 'Azzahra', 'Wijaya', 'Hidayat', 'Kusuma', 'Santoso', 'Firmansyah', 'Utami', 'Setiawan', 'Puspita', 'Hakim'];
const TEACHERS = ['Ratna Wulandari, S.Pd.', 'Budi Santoso, S.Pd.', 'Siti Aminah, S.Si.', 'Agus Prasetyo, S.Pd.', 'Dewi Lestari, S.S.', 'Eko Nugroho, S.Or.', 'Fitri Handayani, S.Pd.', 'Gunawan Saputra, S.Kom.', 'Hesti Rahayu, S.Pd.', 'Irfan Maulana, S.Pd.',
  'Joko Widodo, S.Pd.', 'Kartika Sari, S.Si.', 'Lukman Hakim, S.Pd.', 'Mira Anggraini, S.S.', 'Nanda Pratama, S.Or.', 'Oki Setiawan, S.Kom.', 'Putri Ayu, S.Pd.', 'Rudi Hartono, S.Pd.', 'Sari Indah, S.Pd.', 'Tono Wibowo, S.T.',
  'Umi Kalsum, S.Pd.', 'Vera Oktaviani, S.Si.', 'Wawan Setiadi, S.Pd.', 'Yuni Astuti, S.S.', 'Zainal Arifin, S.Or.', 'Anita Rosa, S.Pd.', 'Bambang Irawan, S.Kom.', 'Cahya Nurlaila, S.Pd.', 'Deni Kurniawan, S.Si.', 'Erni Susanti, S.Pd.',
  'Ferry Gunawan, S.T.', 'Gina Marlina, S.Pd.', 'Hari Purnomo, S.Pd.', 'Ika Fitriani, S.S.', 'Jaka Pratama, S.Or.', 'Kiki Amelia, S.Pd.', 'Lia Permatasari, S.Si.', 'Made Surya, S.Pd.', 'Nina Karlina, S.Pd.', 'Oscar Ramadhan, S.Kom.'];

type Kind = 'SMP' | 'SMA' | 'SMK';
interface SchoolDef {
  slug: string; name: string; npsn: string; address: string; phone: string; kind: Kind; domain: string; kepsek: string;
  state: 'EXPIRING' | 'HEALTHY' | 'OVERDUE' | 'PENDING'; presence: number; startYear: number;
}
const SCHOOLS: SchoolDef[] = [
  { slug: 'smpn1-nusantara', name: 'SMP Negeri 1 Nusantara', npsn: '20100001', address: 'Jl. Pendidikan No. 1, Bandung', phone: '+6281225550101', kind: 'SMP', domain: 'smpn1nusantara.test', kepsek: 'Drs. Hendra Kusuma, M.Pd.', state: 'EXPIRING', presence: 0.96, startYear: 0 },
  { slug: 'smp-harapan-bangsa', name: 'SMP Harapan Bangsa', npsn: '20100002', address: 'Jl. Merdeka No. 22, Surabaya', phone: '+6281225550102', kind: 'SMP', domain: 'harapanbangsa.test', kepsek: 'Dra. Lilis Suryani, M.Pd.', state: 'HEALTHY', presence: 0.93, startYear: 1 },
  { slug: 'sma-cendekia-mandiri', name: 'SMA Cendekia Mandiri', npsn: '20100003', address: 'Jl. Veteran No. 8, Semarang', phone: '+6281225550103', kind: 'SMA', domain: 'cendekiamandiri.test', kepsek: 'Drs. Slamet Riyadi, M.M.', state: 'OVERDUE', presence: 0.9, startYear: 2 },
  { slug: 'smk-teknologi-prima', name: 'SMK Teknologi Prima', npsn: '20100004', address: 'Jl. Industri No. 5, Medan', phone: '+6281225550104', kind: 'SMK', domain: 'teknologiprima.test', kepsek: 'Ir. Rahmat Hidayat, M.T.', state: 'PENDING', presence: 0.95, startYear: 3 },
];
const SUBJECTS: Record<Kind, [string, string][]> = {
  SMP: [['MTK', 'Matematika'], ['IND', 'Bahasa Indonesia'], ['IPA', 'IPA'], ['IPS', 'IPS'], ['ING', 'Bahasa Inggris'], ['PJOK', 'PJOK'], ['SBD', 'Seni Budaya'], ['INF', 'Informatika'], ['PKN', 'PKn'], ['PAI', 'Pendidikan Agama']],
  SMA: [['MTK', 'Matematika'], ['IND', 'Bahasa Indonesia'], ['FIS', 'Fisika'], ['KIM', 'Kimia'], ['BIO', 'Biologi'], ['ING', 'Bahasa Inggris'], ['SEJ', 'Sejarah'], ['EKO', 'Ekonomi'], ['SOS', 'Sosiologi'], ['PJOK', 'PJOK']],
  SMK: [['MTK', 'Matematika'], ['IND', 'Bahasa Indonesia'], ['ING', 'Bahasa Inggris'], ['PDK', 'Pemrograman Dasar'], ['JKM', 'Jaringan Komputer'], ['BSD', 'Basis Data'], ['DGR', 'Desain Grafis'], ['PKN', 'PKn'], ['PJOK', 'PJOK'], ['KWU', 'Kewirausahaan']],
};
function classList(kind: Kind): [string, number][] {
  const out: [string, number][] = [];
  if (kind === 'SMP') for (const g of [7, 8, 9]) for (const l of 'ABCDE') out.push([`${g}${l}`, g]);
  else if (kind === 'SMA') for (const [r, g] of [['X', 10], ['XI', 11], ['XII', 12]] as [string, number][]) for (let n = 1; n <= 5; n++) out.push([`${r}-${n}`, g]);
  else for (const [r, g] of [['X', 10], ['XI', 11], ['XII', 12]] as [string, number][]) for (const j of ['TKJ', 'RPL', 'AKL', 'OTKP', 'TBSM']) out.push([`${r} ${j}`, g]);
  return out;
}

async function resetAll() {
  // TRUNCATE butuh hak yang tidak dimiliki role sistem (mis. pada tabel pendaftar), jadi pakai akun migrasi (postgres).
  const adminUrl = process.env.DATABASE_URL_MIGRATE;
  if (!adminUrl) throw new Error('DATABASE_URL_MIGRATE belum diatur di .env (dibutuhkan untuk reset).');
  const admin = new PrismaClient({ datasources: { db: { url: adminUrl } } });
  try {
    const rows = await admin.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename NOT IN ('_prisma_migrations', 'subscription_plans', 'platform_settings')`;
    const list = rows.map((r) => `"${r.tablename}"`).join(', ');
    await admin.$executeRawUnsafe(`TRUNCATE ${list} RESTART IDENTITY CASCADE`);
    console.log(`Reset: ${rows.length} tabel dikosongkan (paket langganan dipertahankan).`);
  } finally { await admin.$disconnect(); }
}

async function main() {
  if (process.env.SEED_RESET === '1') await resetAll();

  // ---- super admin (selalu disinkronkan dengan .env)
  const superHash = await bcrypt.hash(SUPER_PASSWORD, 12);
  const existingSuper = await db.user.findFirst({ where: { email: { equals: SUPER_EMAIL, mode: 'insensitive' } } });
  const superAdmin = existingSuper
    ? await db.user.update({ where: { id: existingSuper.id }, data: { passwordHash: superHash, isActive: true, deletedAt: null, mustChangePassword: false, role: 'PLATFORM_ADMIN', tenantId: null } })
    : await db.user.create({ data: { email: SUPER_EMAIL, passwordHash: superHash, fullName: 'Super Admin ' + (process.env.APP_NAME?.trim() || 'SABWA'), role: 'PLATFORM_ADMIN', mustChangePassword: false } });
  console.log(`Super admin: ${superAdmin.email}`);

  if ((await db.tenant.count()) > 0) {
    console.log('Sudah ada data sekolah, seed sekolah dilewati. Untuk membangun ulang 4 sekolah contoh: npm run db:reset-seed');
    return;
  }
  const plan = await db.subscriptionPlan.findUnique({ where: { code: 'STANDARD' } });
  if (!plan) throw new Error('Paket STANDARD belum ada. Jalankan `npm run db:migrate` terlebih dahulu.');

  const hash = await bcrypt.hash(DEV_PASSWORD, 10);
  const now = new Date();
  const csv: string[][] = [['sekolah', 'peran', 'nama', 'email', 'kata_sandi']];
  const today = D(ymd(now));
  const schoolDays: Date[] = [];
  for (let i = 0; i < 40 && schoolDays.length < 20; i++) { const d = new Date(today.getTime() - i * DAY); const w = d.getUTCDay(); if (w !== 0 && w !== 6) schoolDays.unshift(d); }

  for (const S of SCHOOLS) {
    const r = rng(1000 + S.startYear);
    const t = await db.tenant.create({ data: { slug: S.slug, name: S.name, npsn: S.npsn, address: S.address, phone: S.phone, isActive: S.state !== 'PENDING', ...(S.state !== 'PENDING' ? { waStatus: 'CONNECTED', waPhoneNumberId: `mock-${S.slug}`, waConnectedAt: new Date() } : { waStatus: 'PENDING' }) } });
    await db.schoolSettings.create({ data: { tenantId: t.id, notificationsEnabled: S.state !== 'PENDING' } });

    // ---- masa layanan (6 bulan kalender) menurut skenario
    const periods: { kind: string; startsAt: Date; endsAt: Date; amountIdr: number; note: string }[] = [];
    if (S.state === 'EXPIRING') { const s = new Date(now.getTime() - 160 * DAY); periods.push({ kind: 'AKTIVASI', startsAt: s, endsAt: addMonths(s, 6), amountIdr: 2_500_000, note: 'Contoh: semester berjalan, sebentar lagi berakhir' }); }
    if (S.state === 'HEALTHY') { const s = new Date(now.getTime() - 40 * DAY); periods.push({ kind: 'AKTIVASI', startsAt: s, endsAt: addMonths(s, 6), amountIdr: 2_500_000, note: 'Contoh: baru diaktifkan' }); }
    if (S.state === 'OVERDUE') {
      const end2 = new Date(now.getTime() - 3 * DAY); const s2 = addMonths(end2, -6); const s1 = addMonths(s2, -6);
      periods.push({ kind: 'AKTIVASI', startsAt: s1, endsAt: s2, amountIdr: 2_500_000, note: 'Contoh: semester pertama' });
      periods.push({ kind: 'PERPANJANGAN', startsAt: s2, endsAt: end2, amountIdr: 2_500_000, note: 'Contoh: lewat jatuh tempo 3 hari, menunggu keputusan super admin' });
    }
    for (const p of periods) await db.servicePeriod.create({ data: { tenantId: t.id, kind: p.kind, startsAt: p.startsAt, endsAt: p.endsAt, amountIdr: p.amountIdr, note: p.note, createdBy: superAdmin.id, createdAt: p.startsAt } });
    await db.subscription.create({ data: { tenantId: t.id, planId: plan.id, status: 'ACTIVE', currentPeriodEnd: periods.length ? periods[periods.length - 1].endsAt : null } });

    // ---- akun
    const mk = async (email: string, fullName: string, role: 'ADMIN' | 'KEPSEK' | 'GURU', roleLabel: string) => {
      const u = await db.user.create({ data: { tenantId: t.id, email, passwordHash: hash, fullName, role, mustChangePassword: false } });
      csv.push([S.name, roleLabel, fullName, email, DEV_PASSWORD]);
      return u;
    };
    const admin = await mk(`admin@${S.domain}`, `Admin ${S.name.replace(/^(SMP Negeri|SMP|SMA|SMK)\s*/, '')}`, 'ADMIN', 'Admin');
    await mk(`kepsek@${S.domain}`, S.kepsek, 'KEPSEK', 'Kepala sekolah');
    const teachers: { id: string; userId: string }[] = [];
    for (let i = 0; i < 10; i++) {
      const u = await mk(`guru${i + 1}@${S.domain}`, TEACHERS[(i + S.startYear * 10) % TEACHERS.length], 'GURU', `Guru ${i + 1}`);
      const tp = await db.teacherProfile.create({ data: { tenantId: t.id, userId: u.id, nip: `${1975 + i + S.startYear}0${(i % 9) + 1}152010011` + `00${i % 10}` } });
      teachers.push({ id: tp.id, userId: u.id });
    }

    // ---- akademik
    const year = await db.academicYear.create({ data: { tenantId: t.id, name: '2026/2027', startDate: D('2026-07-13'), endDate: D('2027-06-26'), isActive: true } });
    const sem = await db.semester.create({ data: { tenantId: t.id, academicYearId: year.id, name: 'Ganjil', startDate: D('2026-07-13'), endDate: D('2027-01-09'), isActive: true } });
    await db.semester.create({ data: { tenantId: t.id, academicYearId: year.id, name: 'Genap', startDate: D('2027-01-11'), endDate: D('2027-06-26') } });
    await db.academicCalendar.create({ data: { tenantId: t.id, date: D('2026-12-25'), name: 'Hari Raya Natal' } });

    const classDefs = classList(S.kind);
    const classes = classDefs.map(([name, grade]) => ({ id: randomUUID(), name, grade }));
    await db.schoolClass.createMany({ data: classes.map((c) => ({ id: c.id, tenantId: t.id, academicYearId: year.id, name: c.name, gradeLevel: c.grade })) });
    const subjects = SUBJECTS[S.kind].map(([code, name]) => ({ id: randomUUID(), code, name }));
    await db.subject.createMany({ data: subjects.map((s) => ({ id: s.id, tenantId: t.id, code: s.code, name: s.name })) });

    // Jadwal tanpa bentrok: slot = (2*mapel + k + 2*kelas) mod 40  (5 hari x 8 jam)
    const assigns: any[] = []; const sched: any[] = []; const cats: any[] = []; const assignMeta: { id: string; classIdx: number }[] = [];
    classes.forEach((c, ci) => subjects.forEach((s, si) => {
      const aid = randomUUID(); assigns.push({ id: aid, tenantId: t.id, teacherId: teachers[si].id, classId: c.id, subjectId: s.id, semesterId: sem.id }); assignMeta.push({ id: aid, classIdx: ci });
      for (let k = 0; k < 2; k++) {
        const slot = (2 * si + k + 2 * ci) % 40; const day = Math.floor(slot / 8) + 1; const start = 7 * 60 + (slot % 8) * 45;
        sched.push({ id: randomUUID(), tenantId: t.id, assignmentId: aid, semesterId: sem.id, teacherId: teachers[si].id, classId: c.id, subjectId: s.id, dayOfWeek: day, startMin: start, endMin: start + 45, room: `R-${c.name}` });
      }
      for (const [nm, kind, w] of [['UH', 'TUGAS', 20], ['UTS', 'UJIAN', 30], ['UAS', 'UJIAN', 50]] as [string, string, number][]) cats.push({ id: randomUUID(), tenantId: t.id, assignmentId: aid, name: nm, kind, weight: w, maxScore: 100 });
    }));
    for (const part of chunks(assigns, 500)) await db.teachingAssignment.createMany({ data: part });
    for (const part of chunks(sched, 500)) await db.teachingSchedule.createMany({ data: part });
    for (const part of chunks(cats, 500)) await db.gradeCategory.createMany({ data: part });

    for (let i = 0; i < 10; i++) await db.homeroomAssignment.create({ data: { tenantId: t.id, classId: classes[i].id, teacherId: teachers[i].id, academicYearId: year.id, validFrom: D('2026-07-13'), createdBy: admin.id } });

    // ---- siswa: 15 kelas x 20
    const students: { id: string; classId: string; classIdx: number }[] = [];
    const stuRows: any[] = [], enrRows: any[] = [], parRows: any[] = [];
    let seq = 0;
    classes.forEach((c, ci) => {
      for (let i = 0; i < 20; i++) {
        seq++;
        const sid = randomUUID(); const f = FIRST[(i + ci * 3) % FIRST.length]; const l = LAST[(i * 7 + ci + seq) % LAST.length];
        students.push({ id: sid, classId: c.id, classIdx: ci });
        stuRows.push({ id: sid, tenantId: t.id, nis: `26${S.startYear + 1}${String(seq).padStart(4, '0')}`, fullName: `${f} ${l}`, gender: i % 2 === 0 ? 'L' : 'P', entryYear: 2026 - (c.grade - (S.kind === 'SMP' ? 7 : 10)) });
        enrRows.push({ id: randomUUID(), tenantId: t.id, studentId: sid, classId: c.id, academicYearId: year.id, startedAt: D('2026-07-13') });
        parRows.push({ id: randomUUID(), tenantId: t.id, studentId: sid, name: `Orang tua ${f}`, phoneE164: `+62855${S.startYear + 1}${String(seq).padStart(6, '0')}`, isPrimary: true });
      }
    });
    for (const part of chunks(stuRows, 500)) await db.studentProfile.createMany({ data: part });
    for (const part of chunks(enrRows, 500)) await db.enrollment.createMany({ data: part });
    for (const part of chunks(parRows, 500)) await db.parentContact.createMany({ data: part });

    // ---- absensi 20 hari sekolah terakhir + nilai (sekolah yang sudah berjalan)
    if (S.state !== 'PENDING') {
      const att: any[] = [];
      for (const d of schoolDays) for (const s of students) {
        const x = r(); let status = 'HADIR';
        if (x > S.presence) { const y = r(); status = y < 0.4 ? 'SAKIT' : y < 0.7 ? 'IZIN' : 'ALPA'; } else if (r() < 0.04) status = 'TERLAMBAT';
        att.push({ tenantId: t.id, studentId: s.id, classId: s.classId, date: d, status, recordedBy: admin.id });
      }
      for (const part of chunks(att, 2000)) await db.dailyAttendance.createMany({ data: part });
      const tatt: any[] = [];
      for (const d of schoolDays) for (const tc of teachers) { const x = r(); tatt.push({ tenantId: t.id, teacherId: tc.id, date: d, status: x < 0.94 ? 'HADIR' : x < 0.97 ? 'SAKIT' : 'IZIN', recordedBy: admin.id }); }
      for (const part of chunks(tatt, 2000)) await db.teacherAttendance.createMany({ data: part });

      const byClass = new Map<number, typeof students>();
      students.forEach((s) => { if (!byClass.has(s.classIdx)) byClass.set(s.classIdx, []); byClass.get(s.classIdx)!.push(s); });
      const gr: any[] = []; const catByAssign = new Map<string, any[]>();
      cats.forEach((c) => { if (!catByAssign.has(c.assignmentId)) catByAssign.set(c.assignmentId, []); catByAssign.get(c.assignmentId)!.push(c); });
      assignMeta.forEach((a, idx) => {
        const teacherUser = teachers[idx % subjects.length].userId;
        for (const c of catByAssign.get(a.id) ?? []) for (const s of byClass.get(a.classIdx) ?? []) gr.push({ id: randomUUID(), tenantId: t.id, categoryId: c.id, studentId: s.id, score: Math.round((55 + r() * 43) * 10) / 10, updatedBy: teacherUser });
      });
      for (const part of chunks(gr, 2000)) await db.gradeRecord.createMany({ data: part });
    }
    console.log(`Sekolah dibuat: ${S.name} (${S.state}) · 12 akun · ${classes.length} kelas · ${students.length} siswa`);
  }

  // ---- pendaftar PIC contoh (hanya terlihat oleh super admin)
  const base = { school_days: 6 };
  const regs = [
    { refCode: 'SBW-20261118-CONT1', status: 'BARU', schoolName: 'SD Contoh Mentari', npsn: '20199901', schoolLevel: 'SD_MI', ownership: 'SWASTA', accreditation: 'B', address: 'Jl. Melati No. 3', province: 'Jawa Barat', city: 'Kota Bandung', district: 'Coblong', postalCode: '40132', picName: 'Ibu Contoh Satu', picPosition: 'OPERATOR', schoolPhone: '+6281225559001', picEmail: 'pic1@contoh.test', picWhatsapp: '+6281200000001', bestContactTime: 'PAGI', studentCount: 180, teacherCount: 14, classCount: 6, attendanceMethod: 'KERTAS', hasWaNumber: 'RENCANA', startTarget: '1_BULAN' },
    { refCode: 'SBW-20261117-CONT2', status: 'DIHUBUNGI', schoolName: 'SMA Pelita Ilmu', npsn: '20199902', schoolLevel: 'SMA_MA', ownership: 'SWASTA', accreditation: 'A', address: 'Jl. Anggrek No. 10', province: 'Jawa Timur', city: 'Kota Malang', district: 'Klojen', postalCode: '65111', picName: 'Bapak Contoh Dua', picPosition: 'WAKIL_KEPALA', schoolPhone: '+6281225559002', picEmail: 'pic2@contoh.test', picWhatsapp: '+6281200000002', bestContactTime: 'SIANG', studentCount: 420, teacherCount: 32, classCount: 12, attendanceMethod: 'EXCEL', hasWaNumber: 'SUDAH', startTarget: 'SEGERA' },
    { refCode: 'SBW-20261115-CONT3', status: 'DEMO', schoolName: 'MTs Al-Hikmah Contoh', npsn: '20199903', schoolLevel: 'SMP_MTS', ownership: 'SWASTA', accreditation: 'B', address: 'Jl. Kenanga No. 7', province: 'Jawa Tengah', city: 'Kota Surakarta', district: 'Laweyan', postalCode: '57148', picName: 'Ibu Contoh Tiga', picPosition: 'KEPALA_SEKOLAH', schoolPhone: '+6281225559003', picEmail: 'pic3@contoh.test', picWhatsapp: '+6281200000003', bestContactTime: 'SORE', studentCount: 260, teacherCount: 21, classCount: 9, attendanceMethod: 'FINGERPRINT', hasWaNumber: 'SUDAH', startTarget: 'SEMESTER_DEPAN' },
  ];
  for (const g of regs) {
    await db.schoolRegistration.create({ data: { ...g, schoolDays: base.school_days, interestedFeatures: ['ABSENSI_HARIAN', 'WHATSAPP', 'LAPORAN'], parentWaEstimate: '50_75', wantDemo: true, notes: 'DATA CONTOH untuk mencoba alur pendaftar. Boleh dihapus/diabaikan.', source: 'INSTAGRAM', consentData: true, consentContact: true } });
  }

  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  writeFileSync('../../akun-demo.csv', '﻿' + csv.map((r) => r.map(esc).join(',')).join('\n') + '\n');
  console.log('\nSeed selesai.');
  console.log(`Daftar akun sekolah (email + kata sandi awal) ada di: akun-demo.csv (folder utama proyek, tidak ikut Git)`);
  console.log(`Kata sandi semua akun sekolah contoh: ${DEV_PASSWORD}`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => db.$disconnect());
