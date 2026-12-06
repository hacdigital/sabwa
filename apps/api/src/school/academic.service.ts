import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../common/audit.service';
import { fromDbDate, toDbDate } from '../common/lib/time';
import { TenantAccess } from '../common/tenant-access.service';
import type { TenantUser } from '../common/types';
import { PrismaService } from '../prisma/prisma.service';

const fmtRange = <T extends { startDate: Date; endDate: Date }>(r: T) => ({ ...r, startDate: fromDbDate(r.startDate), endDate: fromDbDate(r.endDate) });

@Injectable()
export class AcademicService {
  constructor(private prisma: PrismaService, private audit: AuditService, private access: TenantAccess) {}

  // ---- Tahun ajaran
  years(u: TenantUser) {
    return this.prisma.forTenant(u.tenantId, async (tx) => (await tx.academicYear.findMany({ orderBy: { startDate: 'desc' } })).map(fmtRange));
  }

  createYear(u: TenantUser, d: { name: string; startDate: string; endDate: string }) {
    if (d.endDate <= d.startDate) throw new BadRequestException('Tanggal selesai harus setelah tanggal mulai');
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const y = await tx.academicYear.create({ data: { tenantId: u.tenantId, name: d.name, startDate: toDbDate(d.startDate), endDate: toDbDate(d.endDate) } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'CREATE', entity: 'academic_year', entityId: y.id, data: d });
      return fmtRange(y);
    });
  }

  activateYear(u: TenantUser, id: string) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const y = await tx.academicYear.findUnique({ where: { id } });
      if (!y) throw new NotFoundException('Tahun ajaran tidak ditemukan');
      await tx.semester.updateMany({ where: { isActive: true }, data: { isActive: false } });
      await tx.academicYear.updateMany({ where: { isActive: true }, data: { isActive: false } });
      await tx.academicYear.update({ where: { id }, data: { isActive: true } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'ACTIVATE', entity: 'academic_year', entityId: id });
      return { ok: true };
    });
  }

  // ---- Semester
  semesters(u: TenantUser, yearId?: string) {
    return this.prisma.forTenant(u.tenantId, async (tx) =>
      (await tx.semester.findMany({ where: yearId ? { academicYearId: yearId } : {}, orderBy: { startDate: 'asc' } })).map(fmtRange));
  }

  createSemester(u: TenantUser, d: { academicYearId: string; name: string; startDate: string; endDate: string }) {
    if (d.endDate <= d.startDate) throw new BadRequestException('Tanggal selesai harus setelah tanggal mulai');
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const y = await tx.academicYear.findUnique({ where: { id: d.academicYearId } });
      if (!y) throw new NotFoundException('Tahun ajaran tidak ditemukan');
      const s = await tx.semester.create({ data: { tenantId: u.tenantId, academicYearId: y.id, name: d.name, startDate: toDbDate(d.startDate), endDate: toDbDate(d.endDate) } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'CREATE', entity: 'semester', entityId: s.id, data: d });
      return fmtRange(s);
    });
  }

  activateSemester(u: TenantUser, id: string) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const s = await tx.semester.findUnique({ where: { id }, include: { academicYear: true } });
      if (!s) throw new NotFoundException('Semester tidak ditemukan');
      if (!s.academicYear.isActive) throw new BadRequestException('Aktifkan tahun ajarannya terlebih dahulu');
      await tx.semester.updateMany({ where: { isActive: true }, data: { isActive: false } });
      await tx.semester.update({ where: { id }, data: { isActive: true } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'ACTIVATE', entity: 'semester', entityId: id });
      return { ok: true };
    });
  }

  // ---- Kelas
  classes(u: TenantUser, yearId?: string) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const year = yearId ? { id: yearId } : await tx.academicYear.findFirst({ where: { isActive: true } });
      if (!year) return [];
      const visible = await this.access.visibleClassIds(tx, u);
      const rows = await tx.schoolClass.findMany({
        where: { academicYearId: year.id, ...(visible ? { id: { in: visible } } : {}) },
        orderBy: [{ gradeLevel: 'asc' }, { name: 'asc' }],
        include: { _count: { select: { enrollments: { where: { endedAt: null } } } }, homerooms: { where: { validTo: null }, include: { teacher: { include: { user: { select: { fullName: true } } } } } } },
      });
      return rows.map((c) => ({
        id: c.id, name: c.name, gradeLevel: c.gradeLevel, academicYearId: c.academicYearId, studentCount: c._count.enrollments,
        homeroom: c.homerooms[0] ? { teacherId: c.homerooms[0].teacherId, name: c.homerooms[0].teacher.user.fullName } : null,
      }));
    });
  }

  createClass(u: TenantUser, d: { name: string; gradeLevel: number; academicYearId?: string }) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const yearId = d.academicYearId ?? (await this.access.activeYear(tx)).id;
      const y = await tx.academicYear.findUnique({ where: { id: yearId } });
      if (!y) throw new NotFoundException('Tahun ajaran tidak ditemukan');
      const c = await tx.schoolClass.create({ data: { tenantId: u.tenantId, academicYearId: y.id, name: d.name, gradeLevel: d.gradeLevel } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'CREATE', entity: 'class', entityId: c.id, data: d });
      return c;
    });
  }

  updateClass(u: TenantUser, id: string, d: { name?: string; gradeLevel?: number }) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const c = await tx.schoolClass.update({ where: { id }, data: d });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'UPDATE', entity: 'class', entityId: id, data: d });
      return c;
    });
  }

  deleteClass(u: TenantUser, id: string) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const used = await tx.enrollment.count({ where: { classId: id } });
      if (used > 0) throw new ConflictException('Kelas sudah memiliki riwayat siswa dan tidak dapat dihapus');
      const sched = await tx.teachingAssignment.count({ where: { classId: id } });
      if (sched > 0) throw new ConflictException('Kelas sudah memiliki penugasan mengajar');
      await tx.schoolClass.delete({ where: { id } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'DELETE', entity: 'class', entityId: id });
      return { ok: true };
    });
  }

  // ---- Mata pelajaran
  subjects(u: TenantUser) {
    return this.prisma.forTenant(u.tenantId, (tx) => tx.subject.findMany({ orderBy: { name: 'asc' } }));
  }

  createSubject(u: TenantUser, d: { code: string; name: string }) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const s = await tx.subject.create({ data: { tenantId: u.tenantId, code: d.code.trim().toUpperCase(), name: d.name.trim() } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'CREATE', entity: 'subject', entityId: s.id, data: d });
      return s;
    });
  }

  updateSubject(u: TenantUser, id: string, d: { code?: string; name?: string }) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const s = await tx.subject.update({ where: { id }, data: { ...(d.code ? { code: d.code.trim().toUpperCase() } : {}), ...(d.name ? { name: d.name.trim() } : {}) } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'UPDATE', entity: 'subject', entityId: id, data: d });
      return s;
    });
  }

  deleteSubject(u: TenantUser, id: string) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      if ((await tx.teachingAssignment.count({ where: { subjectId: id } })) > 0) throw new ConflictException('Mata pelajaran sudah dipakai pada penugasan mengajar');
      await tx.subject.delete({ where: { id } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'DELETE', entity: 'subject', entityId: id });
      return { ok: true };
    });
  }

  // ---- Kalender akademik
  calendar(u: TenantUser, from?: string, to?: string) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const rows = await tx.academicCalendar.findMany({
        where: { ...(from || to ? { date: { ...(from ? { gte: toDbDate(from) } : {}), ...(to ? { lte: toDbDate(to) } : {}) } } : {}) },
        orderBy: { date: 'asc' },
      });
      return rows.map((r) => ({ ...r, date: fromDbDate(r.date) }));
    });
  }

  addCalendar(u: TenantUser, d: { date: string; name: string; isHoliday?: boolean }) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const r = await tx.academicCalendar.create({ data: { tenantId: u.tenantId, date: toDbDate(d.date), name: d.name, isHoliday: d.isHoliday ?? true } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'CREATE', entity: 'calendar', entityId: r.id, data: d });
      return { ...r, date: fromDbDate(r.date) };
    });
  }

  /** Libur nasional TETAP tanggal setiap tahun. Libur keagamaan/cuti bersama berubah tiap tahun: admin menambahkannya sendiri sesuai SKB. */
  addNationalFixed(u: TenantUser, year: number) {
    const list: [string, string][] = [['01-01', 'Tahun Baru Masehi'], ['05-01', 'Hari Buruh Internasional'], ['06-01', 'Hari Lahir Pancasila'], ['08-17', 'Hari Kemerdekaan RI'], ['12-25', 'Hari Raya Natal']];
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const r = await tx.academicCalendar.createMany({ data: list.map(([md, name]) => ({ tenantId: u.tenantId, date: toDbDate(`${year}-${md}`), name, isHoliday: true })), skipDuplicates: true });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'CREATE', entity: 'calendar', data: { nationalFixed: year, added: r.count } });
      return { added: r.count };
    });
  }

  /** Libur rentang tanggal (mis. libur semester, ujian). Maksimal 120 hari sekali tambah. */
  addCalendarRange(u: TenantUser, d: { from: string; to: string; name: string }) {
    const a = toDbDate(d.from), b = toDbDate(d.to);
    const days = Math.round((b.getTime() - a.getTime()) / 86_400_000) + 1;
    if (days < 1) throw new BadRequestException('Tanggal selesai harus sama atau setelah tanggal mulai');
    if (days > 120) throw new BadRequestException('Rentang libur maksimal 120 hari sekali tambah');
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const data = Array.from({ length: days }, (_, i) => ({ tenantId: u.tenantId, date: new Date(a.getTime() + i * 86_400_000), name: d.name, isHoliday: true }));
      const r = await tx.academicCalendar.createMany({ data, skipDuplicates: true });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'CREATE', entity: 'calendar', data: { ...d, added: r.count } });
      return { added: r.count };
    });
  }

  removeCalendar(u: TenantUser, id: string) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      await tx.academicCalendar.delete({ where: { id } });
      return { ok: true };
    });
  }
}
