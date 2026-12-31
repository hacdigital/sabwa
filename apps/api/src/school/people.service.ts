import { Prisma, type StudentProfile } from '@prisma/client';
import { tableOrder, tablePage, type PageOptions } from '../common/lib/table-page';
import { BadRequestException, ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { AuditService } from '../common/audit.service';
import { JwtAuthGuard } from '../common/guards';
import { parseCsv } from '../common/lib/csv';
import { generateTempPassword } from '../common/lib/password';
import { normalizeIdPhone } from '../common/lib/phone';
import { PlanLimits } from '../common/plan-limits.service';
import { TenantAccess } from '../common/tenant-access.service';
import type { TenantUser, Tx } from '../common/types';
import type { ContactDto, ContactPatchDto, StudentDto, StudentPatchDto } from './student.dto';
import { PrismaService } from '../prisma/prisma.service';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type StudentChanges = Omit<StudentPatchDto, 'classId'>;

// Cek juga kolom lama yang tidak ikut dikirim pada PATCH.
function checkStudent(data: Pick<StudentProfile, 'fullName' | 'nis' | 'nisn' | 'gender' | 'entryYear'>) {
  if (!data.fullName?.trim() || data.fullName.trim().length < 2) throw new BadRequestException('Nama lengkap minimal 2 karakter.');
  if (!data.nis?.trim()) throw new BadRequestException('NIS wajib diisi.');
  if (!data.nisn?.trim()) throw new BadRequestException('NISN wajib diisi.');
  if (data.gender !== 'L' && data.gender !== 'P') throw new BadRequestException('Pilih jenis kelamin.');
  if (!data.entryYear || !Number.isInteger(data.entryYear) || data.entryYear < 1990 || data.entryYear > 2100) {
    throw new BadRequestException('Tahun masuk harus antara 1990 dan 2100.');
  }
}

@Injectable()
export class PeopleService {
  constructor(
    private prisma: PrismaService, private audit: AuditService, private access: TenantAccess,
    private limits: PlanLimits, private guard: JwtAuthGuard,
  ) {}

  // ================= GURU & KEPALA SEKOLAH =================
  async teachers(u: TenantUser, q?: string, includeInactive = false) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const rows = await tx.teacherProfile.findMany({
        where: {
          user: { deletedAt: null, ...(includeInactive ? {} : { isActive: true }), ...(q ? { OR: [{ fullName: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }] } : {}) },
        },
        include: { user: true, homerooms: { where: { validTo: null }, include: { class: { select: { name: true } } } } },
        orderBy: { user: { fullName: 'asc' } },
      });
      return rows.map((t) => ({
        id: t.id, userId: t.userId, fullName: t.user.fullName, email: t.user.email, nip: t.nip, phone: t.phone,
        isActive: t.user.isActive, homeroomClass: t.homerooms[0]?.class.name ?? null,
      }));
    });
  }

  async createTeacher(u: TenantUser, d: { fullName: string; email: string; nip?: string; phone?: string }) {
    const temp = generateTempPassword();
    const hash = await bcrypt.hash(temp, 12);
    const created = await this.prisma.forTenant(u.tenantId, async (tx) => {
      await this.limits.assertUserQuota(tx, u.tenantId);
      return this.insertTeacher(tx, u, d, hash);
    });
    return { ...created, temporaryPassword: temp };
  }

  private async insertTeacher(tx: Tx, u: TenantUser, d: { fullName: string; email: string; nip?: string; phone?: string }, hash: string) {
    const phone = d.phone ? normalizeIdPhone(d.phone) : null;
    if (d.phone && !phone) throw new BadRequestException('Nomor telepon guru tidak valid');
    const user = await tx.user.create({
      data: { tenantId: u.tenantId, email: d.email.trim().toLowerCase(), passwordHash: hash, fullName: d.fullName.trim(), role: 'GURU', mustChangePassword: true },
    });
    const t = await tx.teacherProfile.create({ data: { tenantId: u.tenantId, userId: user.id, nip: d.nip || null, phone } });
    await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'CREATE', entity: 'teacher', entityId: t.id, data: { email: user.email, fullName: user.fullName } });
    return { id: t.id, userId: user.id, fullName: user.fullName, email: user.email };
  }

  async updateTeacher(u: TenantUser, id: string, d: { fullName?: string; email?: string; nip?: string; phone?: string }) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const t = await tx.teacherProfile.findUnique({ where: { id } });
      if (!t) throw new NotFoundException('Guru tidak ditemukan');
      const phone = d.phone === undefined ? undefined : d.phone === '' ? null : normalizeIdPhone(d.phone);
      if (d.phone && !phone) throw new BadRequestException('Nomor telepon guru tidak valid');
      await tx.user.update({ where: { id: t.userId }, data: { ...(d.fullName ? { fullName: d.fullName.trim() } : {}), ...(d.email ? { email: d.email.trim().toLowerCase() } : {}) } });
      await tx.teacherProfile.update({ where: { id }, data: { ...(d.nip !== undefined ? { nip: d.nip || null } : {}), ...(phone !== undefined ? { phone } : {}) } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'UPDATE', entity: 'teacher', entityId: id, data: d });
      this.guard.invalidate(t.userId);
      return { ok: true };
    });
  }

  async setUserActive(u: TenantUser, userId: string, active: boolean) {
    if (userId === u.id) throw new BadRequestException('Anda tidak dapat menonaktifkan akun sendiri');
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const target = await tx.user.findUnique({ where: { id: userId } });
      if (!target || target.deletedAt) throw new NotFoundException('Pengguna tidak ditemukan');
      if (target.role === 'ADMIN' || target.role === 'PLATFORM_ADMIN') throw new BadRequestException('Akun admin dikelola oleh pengelola layanan');
      if (active) await this.limits.assertUserQuota(tx, u.tenantId);
      await tx.user.update({ where: { id: userId }, data: { isActive: active } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: active ? 'ACTIVATE' : 'DEACTIVATE', entity: 'user', entityId: userId });
      this.guard.invalidate(userId);
      return { ok: true };
    });
  }

  /** Mengatur ulang kata sandi: kata sandi sementara ditampilkan SEKALI dan wajib diganti saat masuk. */
  async resetPassword(u: TenantUser, userId: string) {
    const temp = generateTempPassword();
    const hash = await bcrypt.hash(temp, 12);
    await this.prisma.forTenant(u.tenantId, async (tx) => {
      const target = await tx.user.findUnique({ where: { id: userId } });
      if (!target || target.deletedAt) throw new NotFoundException('Pengguna tidak ditemukan');
      if (target.role === 'ADMIN' || target.role === 'PLATFORM_ADMIN') throw new BadRequestException('Akun admin dikelola oleh pengelola layanan');
      await tx.user.update({ where: { id: userId }, data: { passwordHash: hash, mustChangePassword: true } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'RESET_PASSWORD', entity: 'user', entityId: userId });
    });
    this.guard.invalidate(userId);
    return { temporaryPassword: temp };
  }

  async importTeachers(u: TenantUser, csv: string) {
    const rows = parseCsv(csv);
    if (rows.length === 0) throw new BadRequestException('File kosong atau tidak memiliki baris data');
    if (rows.length > 500) throw new BadRequestException('Maksimal 500 baris per impor');
    const errors: { row: number; message: string }[] = [];
    const seen = new Set<string>();
    rows.forEach((r, i) => {
      const n = i + 2;
      const email = (r.email ?? '').toLowerCase();
      if (!r.nama) errors.push({ row: n, message: 'Kolom nama kosong' });
      if (!EMAIL_RE.test(email)) errors.push({ row: n, message: 'Email tidak valid' });
      else if (seen.has(email)) errors.push({ row: n, message: 'Email ganda dalam file' });
      seen.add(email);
      if (r.hp && !normalizeIdPhone(r.hp)) errors.push({ row: n, message: 'Nomor HP tidak valid' });
    });
    if (errors.length) throw new UnprocessableEntityException({ message: 'Impor dibatalkan: perbaiki data berikut', errors });

    const prepared = await Promise.all(rows.map(async (r) => { const pw = generateTempPassword(); return { r, pw, hash: await bcrypt.hash(pw, 10) }; }));
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      await this.limits.assertUserQuota(tx, u.tenantId, rows.length);
      const out: { fullName: string; email: string; temporaryPassword: string }[] = [];
      for (const p of prepared) {
        const t = await this.insertTeacher(tx, u, { fullName: p.r.nama, email: p.r.email, nip: p.r.nip, phone: p.r.hp }, p.hash);
        out.push({ fullName: t.fullName, email: t.email, temporaryPassword: p.pw });
      }
      return { created: out.length, accounts: out };
    });
  }

  async kepsekList(u: TenantUser) {
    return this.prisma.forTenant(u.tenantId, (tx) => tx.user.findMany({
      where: { role: 'KEPSEK', deletedAt: null }, select: { id: true, fullName: true, email: true, isActive: true }, orderBy: { fullName: 'asc' },
    }));
  }

  async createKepsek(u: TenantUser, d: { fullName: string; email: string }) {
    const temp = generateTempPassword();
    const hash = await bcrypt.hash(temp, 12);
    const user = await this.prisma.forTenant(u.tenantId, async (tx) => {
      await this.limits.assertUserQuota(tx, u.tenantId);
      const created = await tx.user.create({ data: { tenantId: u.tenantId, email: d.email.trim().toLowerCase(), passwordHash: hash, fullName: d.fullName.trim(), role: 'KEPSEK', mustChangePassword: true } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'CREATE', entity: 'kepsek', entityId: created.id, data: { email: created.email } });
      return created;
    });
    return { id: user.id, fullName: user.fullName, email: user.email, temporaryPassword: temp };
  }

  // ================= SISWA =================
  async students(u: TenantUser, p: { q?: string; classId?: string; status?: string } & PageOptions) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const search = `%${p.q}%`;
      const source = Prisma.sql`
        FROM student_profiles s
        LEFT JOIN LATERAL (
          SELECT c.id, c.name FROM enrollments e JOIN school_classes c ON c.id = e.class_id
          WHERE e.student_id = s.id AND e.ended_at IS NULL
            ${p.classId ? Prisma.sql`AND e.class_id = ${p.classId}::uuid` : Prisma.empty}
          ORDER BY e.started_at DESC, e.id LIMIT 1
        ) cls ON true
        WHERE s.deleted_at IS NULL
          ${p.classId ? Prisma.sql`AND cls.id IS NOT NULL` : Prisma.empty}
          ${p.status ? Prisma.sql`AND s.status = ${p.status}::student_status` : Prisma.empty}
          ${p.q ? Prisma.sql`AND (s.full_name ILIKE ${search} OR s.nis LIKE ${search} OR s.nisn LIKE ${search})` : Prisma.empty}`;
      const order = tableOrder(p, {
        fullName: Prisma.sql`lower(s.full_name)`,
        nis: Prisma.sql`CASE WHEN s.nis ~ '^[0-9]{1,30}$' THEN lpad(s.nis, 30, '0') ELSE lower(nullif(s.nis, '')) END`,
        class: Prisma.sql`CASE WHEN cls.name ~ '^[0-9]' THEN lpad(substring(cls.name from '^[0-9]+'), 8, '0') || lower(cls.name)
          ELSE lower(cls.name) END`,
        // Urutan label: Belum ada, Belum diverifikasi, Terverifikasi.
        contacts: Prisma.sql`(SELECT CASE WHEN count(*) = 0 THEN 0
          WHEN bool_or(pc.is_verified AND pc.wa_consent) THEN 2 ELSE 1 END
          FROM parent_contacts pc WHERE pc.student_id = s.id)`,
      }, p.sort === 'fullName' ? Prisma.sql`s.id` : Prisma.sql`lower(s.full_name), s.id`);
      type StudentRow = Pick<StudentProfile, 'id' | 'nis' | 'nisn' | 'fullName' | 'gender' | 'status' | 'entryYear'>
        & { class: { id: string; name: string } | null };
      const { rows, ...pagination } = await tablePage<StudentRow>(tx, p, {
        select: Prisma.sql`s.id, s.nis, s.nisn, s.full_name AS "fullName", s.gender, s.status,
          s.entry_year AS "entryYear", row_to_json(cls) AS class`,
        source, order,
      });
      const contacts = await tx.parentContact.findMany({ where: { studentId: { in: rows.map(s => s.id) } } });
      return {
        ...pagination,
        items: rows.map((s) => ({
          ...s,
          contacts: contacts.filter(c => c.studentId === s.id).map((c) => ({
            id: c.id, name: c.name, relation: c.relation, phone: c.phoneE164, isPrimary: c.isPrimary, isVerified: c.isVerified, waConsent: c.waConsent,
          })),
        })),
      };
    });
  }

  async classStudents(u: TenantUser, classId: string) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      await this.access.assertCanViewClass(tx, u, classId);
      return this.access.classStudents(tx, classId);
    });
  }

  private async enroll(tx: Tx, u: TenantUser, studentId: string, classId: string) {
    const cls = await tx.schoolClass.findUnique({ where: { id: classId } });
    if (!cls) throw new NotFoundException('Kelas tidak ditemukan');
    await tx.enrollment.updateMany({ where: { studentId, academicYearId: cls.academicYearId, endedAt: null }, data: { endedAt: new Date() } });
    await tx.enrollment.create({ data: { tenantId: u.tenantId, studentId, classId, academicYearId: cls.academicYearId } });
  }

  async createStudent(u: TenantUser, d: StudentDto) {
    checkStudent(d);
    if (!d.classId) throw new BadRequestException('Pilih kelas siswa.');
    if (!d.contacts?.length || d.contacts.some(c => !c.name?.trim() || !c.relation?.trim() || !c.phone?.trim())) {
      throw new BadRequestException('Lengkapi nama, hubungan, dan nomor WhatsApp orang tua atau wali.');
    }
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      await this.limits.assertStudentQuota(tx, u.tenantId);
      const s = await tx.studentProfile.create({
        data: { tenantId: u.tenantId, fullName: d.fullName.trim(), nis: d.nis.trim(), nisn: d.nisn.trim(), gender: d.gender, entryYear: d.entryYear },
      });
      await this.enroll(tx, u, s.id, d.classId);
      let first = true;
      for (const c of d.contacts) {
        const phone = normalizeIdPhone(c.phone);
        if (!phone) throw new BadRequestException(`Nomor WhatsApp tidak valid: ${c.phone}`);
        await tx.parentContact.create({ data: { tenantId: u.tenantId, studentId: s.id, name: c.name.trim(), relation: c.relation.trim(), phoneE164: phone, isPrimary: c.isPrimary ?? first } });
        first = false;
      }
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'CREATE', entity: 'student', entityId: s.id, data: { nis: d.nis, classId: d.classId } });
      return { id: s.id };
    });
  }

  async updateStudent(u: TenantUser, id: string, d: StudentPatchDto) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const existing = await tx.studentProfile.findFirst({ where: { id, deletedAt: null } });
      if (!existing) throw new NotFoundException('Siswa tidak ditemukan');
      if (!Object.values(d).some(value => value !== undefined)) throw new BadRequestException('Tidak ada data siswa yang dikirim.');
      checkStudent({
        fullName: d.fullName === undefined ? existing.fullName : d.fullName,
        nis: d.nis === undefined ? existing.nis : d.nis,
        nisn: d.nisn === undefined ? existing.nisn : d.nisn,
        gender: d.gender === undefined ? existing.gender : d.gender,
        entryYear: d.entryYear === undefined ? existing.entryYear : d.entryYear,
      });
      const enrolled = await tx.enrollment.findFirst({
        where: { studentId: id, endedAt: null, classId: d.classId }, select: { id: true },
      });
      if (!d.classId && !enrolled) throw new BadRequestException('Pilih kelas siswa.');

      const changes: StudentChanges = {};
      if (d.fullName !== undefined && d.fullName.trim() !== existing.fullName) changes.fullName = d.fullName.trim();
      for (const key of ['nis', 'nisn'] as const) {
        if (d[key] === undefined) continue;
        const value = d[key].trim();
        if (value === existing[key]) continue;
        // Nomor siswa yang diarsipkan juga tetap unik di sekolah ini.
        if (await tx.studentProfile.findFirst({ where: { id: { not: id }, [key]: value }, select: { id: true } })) {
          throw new ConflictException(`${key.toUpperCase()} sudah digunakan siswa lain di sekolah ini.`);
        }
        changes[key] = value;
      }
      if (d.gender !== undefined && d.gender !== existing.gender) changes.gender = d.gender;
      if (d.entryYear !== undefined && d.entryYear !== existing.entryYear) changes.entryYear = d.entryYear;
      if (d.status !== undefined && d.status !== existing.status) {
        if (d.status === 'AKTIF') await this.limits.assertStudentQuota(tx, u.tenantId);
        changes.status = d.status;
      }

      const audit = { tenantId: u.tenantId, actorId: u.id, entity: 'student', entityId: id };
      if (Object.keys(changes).length) {
        await tx.studentProfile.update({ where: { id }, data: changes });
        await this.audit.log(tx, { ...audit, action: 'UPDATE', data: changes });
      }
      if (d.classId && !enrolled) {
        await this.enroll(tx, u, id, d.classId);
        await this.audit.log(tx, { ...audit, action: 'MOVE_CLASS', data: { classId: d.classId } });
      }
      return { ok: true };
    });
  }

  /** Arsip (soft delete): riwayat absensi dan nilai tetap tersimpan. */
  async archiveStudent(u: TenantUser, id: string) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const s = await tx.studentProfile.findFirst({ where: { id, deletedAt: null } });
      if (!s) throw new NotFoundException('Siswa tidak ditemukan');
      await tx.studentProfile.update({ where: { id }, data: { deletedAt: new Date(), status: 'NONAKTIF' } });
      await tx.enrollment.updateMany({ where: { studentId: id, endedAt: null }, data: { endedAt: new Date() } });
      // pesan yang belum terkirim tidak relevan lagi
      await tx.notificationQueue.updateMany({ where: { studentId: id, status: { in: ['PENDING', 'PROCESSING'] } }, data: { status: 'CANCELLED', lastError: 'Siswa diarsipkan' } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'ARCHIVE', entity: 'student', entityId: id });
      return { ok: true };
    });
  }

  async moveStudent(u: TenantUser, id: string, classId: string) {
    return this.updateStudent(u, id, { classId });
  }

  // ---- Kontak orang tua/wali
  async addContact(u: TenantUser, studentId: string, d: ContactDto) {
    const phone = normalizeIdPhone(d.phone);
    if (!phone) throw new BadRequestException('Nomor WhatsApp tidak valid. Contoh: 081234567890');
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const s = await tx.studentProfile.findFirst({ where: { id: studentId, deletedAt: null } });
      if (!s) throw new NotFoundException('Siswa tidak ditemukan');
      const count = await tx.parentContact.count({ where: { studentId } });
      const makePrimary = d.isPrimary ?? count === 0;
      if (makePrimary) await tx.parentContact.updateMany({ where: { studentId, isPrimary: true }, data: { isPrimary: false } });
      const c = await tx.parentContact.create({ data: { tenantId: u.tenantId, studentId, name: d.name, relation: d.relation, phoneE164: phone, isPrimary: makePrimary } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'CREATE', entity: 'parent_contact', entityId: c.id, data: { studentId } });
      return { id: c.id };
    });
  }

  async updateContact(u: TenantUser, id: string, d: ContactPatchDto) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const c = await tx.parentContact.findUnique({ where: { id } });
      if (!c) throw new NotFoundException('Kontak tidak ditemukan');
      const data: any = {};
      if (d.name) data.name = d.name;
      if (d.relation) data.relation = d.relation;
      if (d.phone) {
        const phone = normalizeIdPhone(d.phone);
        if (!phone) throw new BadRequestException('Nomor WhatsApp tidak valid');
        if (phone !== c.phoneE164) { data.phoneE164 = phone; data.isVerified = false; data.verifiedAt = null; } // nomor baru wajib diverifikasi ulang
      }
      if (d.isPrimary) { await tx.parentContact.updateMany({ where: { studentId: c.studentId, isPrimary: true }, data: { isPrimary: false } }); data.isPrimary = true; }
      await tx.parentContact.update({ where: { id }, data });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'UPDATE', entity: 'parent_contact', entityId: id, data: { ...d, phone: d.phone ? '[diubah]' : undefined } });
      return { ok: true };
    });
  }

  /** Admin menandai nomor terverifikasi setelah memastikan ke orang tua, sekaligus mencatat persetujuan menerima WhatsApp. */
  async verifyContact(u: TenantUser, id: string, d: { verified: boolean; waConsent: boolean }) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const c = await tx.parentContact.findUnique({ where: { id } });
      if (!c) throw new NotFoundException('Kontak tidak ditemukan');
      await tx.parentContact.update({ where: { id }, data: { isVerified: d.verified, waConsent: d.waConsent, verifiedAt: d.verified ? new Date() : null } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'VERIFY_CONTACT', entity: 'parent_contact', entityId: id, data: d });
      return { ok: true };
    });
  }

  async removeContact(u: TenantUser, id: string) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      await tx.parentContact.delete({ where: { id } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'DELETE', entity: 'parent_contact', entityId: id });
      return { ok: true };
    });
  }

  // ---- Impor siswa (CSV): kolom nis, nisn, nama, jk, kelas, nama_ortu, hp_ortu, hubungan
  async importStudents(u: TenantUser, csv: string) {
    const rows = parseCsv(csv);
    if (rows.length === 0) throw new BadRequestException('File kosong atau tidak memiliki baris data');
    if (rows.length > 1000) throw new BadRequestException('Maksimal 1000 baris per impor');

    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const year = await this.access.activeYear(tx);
      const classes = await tx.schoolClass.findMany({ where: { academicYearId: year.id } });
      const byName = new Map(classes.map((c) => [c.name.toLowerCase(), c.id]));
      const existingNis = new Set((await tx.studentProfile.findMany({ where: { nis: { not: null } }, select: { nis: true } })).map((s) => s.nis!));
      const errors: { row: number; message: string }[] = [];
      const seenNis = new Set<string>();

      rows.forEach((r, i) => {
        const n = i + 2;
        if (!r.nama) errors.push({ row: n, message: 'Kolom nama kosong' });
        if (r.nis) {
          if (existingNis.has(r.nis)) errors.push({ row: n, message: `NIS ${r.nis} sudah terdaftar` });
          else if (seenNis.has(r.nis)) errors.push({ row: n, message: `NIS ${r.nis} ganda dalam file` });
          seenNis.add(r.nis);
        }
        if (r.kelas && !byName.has(r.kelas.toLowerCase())) errors.push({ row: n, message: `Kelas "${r.kelas}" tidak ditemukan pada tahun ajaran aktif` });
        if (r.jk && !['L', 'P'].includes(r.jk.toUpperCase())) errors.push({ row: n, message: 'Kolom jk harus L atau P' });
        if (r.hp_ortu && !normalizeIdPhone(r.hp_ortu)) errors.push({ row: n, message: 'Nomor HP orang tua tidak valid' });
      });
      if (errors.length) throw new UnprocessableEntityException({ message: 'Impor dibatalkan: perbaiki data berikut', errors: errors.slice(0, 200) });

      await this.limits.assertStudentQuota(tx, u.tenantId, rows.length);
      for (const r of rows) {
        const s = await tx.studentProfile.create({
          data: { tenantId: u.tenantId, fullName: r.nama, nis: r.nis || null, nisn: r.nisn || null, gender: r.jk ? (r.jk.toUpperCase() as 'L' | 'P') : undefined },
        });
        if (r.kelas) await this.enroll(tx, u, s.id, byName.get(r.kelas.toLowerCase())!);
        const phone = normalizeIdPhone(r.hp_ortu);
        if (phone) await tx.parentContact.create({ data: { tenantId: u.tenantId, studentId: s.id, name: r.nama_ortu || 'Orang tua/wali', relation: r.hubungan || 'Orang tua', phoneE164: phone, isPrimary: true } });
      }
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'IMPORT', entity: 'student', data: { count: rows.length } });
      return { created: rows.length, note: 'Nomor orang tua hasil impor belum terverifikasi. Verifikasi di menu Siswa sebelum notifikasi diaktifkan.' };
    });
  }

}
