import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../common/audit.service';
import { dateInTz, formatMinutes, isoWeekday, parseHHmm, toDbDate } from '../common/lib/time';
import { TenantAccess } from '../common/tenant-access.service';
import type { TenantUser } from '../common/types';
import { PrismaService } from '../prisma/prisma.service';

const scheduleInclude = {
  assignment: { include: { teacher: { include: { user: { select: { fullName: true } } } }, class: { select: { id: true, name: true } }, subject: { select: { id: true, name: true } } } },
} as const;

function shape(s: any) {
  return {
    id: s.id, assignmentId: s.assignmentId, dayOfWeek: s.dayOfWeek, start: formatMinutes(s.startMin), end: formatMinutes(s.endMin),
    room: s.room, isActive: s.isActive,
    teacher: { id: s.teacherId, name: s.assignment.teacher.user.fullName },
    class: s.assignment.class, subject: s.assignment.subject,
  };
}

@Injectable()
export class TeachingService {
  constructor(private prisma: PrismaService, private audit: AuditService, private access: TenantAccess) {}

  // ---------- Penugasan mengajar
  async assignments(u: TenantUser, f: { teacherId?: string; classId?: string }) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const sem = await tx.semester.findFirst({ where: { isActive: true } });
      if (!sem) return [];
      const teacherId = u.role === 'GURU' ? (u.teacherId ?? 'none') : f.teacherId;
      const rows = await tx.teachingAssignment.findMany({
        where: { semesterId: sem.id, ...(teacherId ? { teacherId } : {}), ...(f.classId ? { classId: f.classId } : {}) },
        include: { teacher: { include: { user: { select: { fullName: true } } } }, class: { select: { id: true, name: true } }, subject: { select: { id: true, name: true } } },
        orderBy: [{ class: { name: 'asc' } }],
      });
      return rows.map((a) => ({ id: a.id, teacher: { id: a.teacherId, name: a.teacher.user.fullName }, class: a.class, subject: a.subject, semesterId: a.semesterId }));
    });
  }

  async createAssignment(u: TenantUser, d: { teacherId: string; classId: string; subjectId: string }) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const sem = await this.access.activeSemester(tx);
      const [t, c, s] = await Promise.all([
        tx.teacherProfile.findUnique({ where: { id: d.teacherId }, include: { user: true } }),
        tx.schoolClass.findUnique({ where: { id: d.classId } }),
        tx.subject.findUnique({ where: { id: d.subjectId } }),
      ]);
      if (!t || !t.user.isActive) throw new NotFoundException('Guru tidak ditemukan atau nonaktif');
      if (!c) throw new NotFoundException('Kelas tidak ditemukan');
      if (!s) throw new NotFoundException('Mata pelajaran tidak ditemukan');
      if (c.academicYearId !== sem.academicYearId) throw new BadRequestException('Kelas bukan milik tahun ajaran aktif');
      const a = await tx.teachingAssignment.create({ data: { tenantId: u.tenantId, teacherId: t.id, classId: c.id, subjectId: s.id, semesterId: sem.id } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'CREATE', entity: 'teaching_assignment', entityId: a.id, data: d });
      return { id: a.id };
    });
  }

  async deleteAssignment(u: TenantUser, id: string) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      if ((await tx.teachingSchedule.count({ where: { assignmentId: id } })) > 0) throw new ConflictException('Hapus jadwal penugasan ini terlebih dahulu');
      if ((await tx.gradeCategory.count({ where: { assignmentId: id } })) > 0) throw new ConflictException('Penugasan sudah memiliki komponen nilai dan tidak dapat dihapus');
      await tx.teachingAssignment.delete({ where: { id } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'DELETE', entity: 'teaching_assignment', entityId: id });
      return { ok: true };
    });
  }

  // ---------- Jadwal
  async schedules(u: TenantUser, f: { teacherId?: string; classId?: string; day?: number }) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const sem = await tx.semester.findFirst({ where: { isActive: true } });
      if (!sem) return [];
      const teacherId = u.role === 'GURU' ? (u.teacherId ?? 'none') : f.teacherId;
      const rows = await tx.teachingSchedule.findMany({
        where: { semesterId: sem.id, isActive: true, ...(teacherId ? { teacherId } : {}), ...(f.classId ? { classId: f.classId } : {}), ...(f.day ? { dayOfWeek: f.day } : {}) },
        include: scheduleInclude, orderBy: [{ dayOfWeek: 'asc' }, { startMin: 'asc' }],
      });
      return rows.map(shape);
    });
  }

  private parseTimes(start: string, end: string) {
    const s = parseHHmm(start);
    const e = parseHHmm(end);
    if (e <= s) throw new BadRequestException('Jam selesai harus setelah jam mulai');
    return { s, e };
  }

  async createSchedule(u: TenantUser, d: { assignmentId: string; dayOfWeek: number; start: string; end: string; room?: string }) {
    const { s, e } = this.parseTimes(d.start, d.end);
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const a = await tx.teachingAssignment.findUnique({ where: { id: d.assignmentId } });
      if (!a) throw new NotFoundException('Penugasan tidak ditemukan');
      const sem = await tx.semester.findUnique({ where: { id: a.semesterId } });
      if (!sem?.isActive) throw new BadRequestException('Penugasan bukan milik semester aktif');
      const row = await tx.teachingSchedule.create({
        data: { tenantId: u.tenantId, assignmentId: a.id, semesterId: a.semesterId, teacherId: a.teacherId, classId: a.classId, subjectId: a.subjectId, dayOfWeek: d.dayOfWeek, startMin: s, endMin: e, room: d.room || null },
      });
      await tx.scheduleChange.create({ data: { tenantId: u.tenantId, scheduleId: row.id, actorId: u.id, action: 'CREATE', after: { ...d } } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'CREATE', entity: 'schedule', entityId: row.id, data: d });
      return { id: row.id };
    });
  }

  async updateSchedule(u: TenantUser, id: string, d: { dayOfWeek?: number; start?: string; end?: string; room?: string }) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const cur = await tx.teachingSchedule.findUnique({ where: { id } });
      if (!cur || !cur.isActive) throw new NotFoundException('Jadwal tidak ditemukan');
      const s = d.start ? parseHHmm(d.start) : cur.startMin;
      const e = d.end ? parseHHmm(d.end) : cur.endMin;
      if (e <= s) throw new BadRequestException('Jam selesai harus setelah jam mulai');
      const before = { dayOfWeek: cur.dayOfWeek, start: formatMinutes(cur.startMin), end: formatMinutes(cur.endMin), room: cur.room };
      await tx.teachingSchedule.update({ where: { id }, data: { dayOfWeek: d.dayOfWeek ?? cur.dayOfWeek, startMin: s, endMin: e, ...(d.room !== undefined ? { room: d.room || null } : {}) } });
      await tx.scheduleChange.create({ data: { tenantId: u.tenantId, scheduleId: id, actorId: u.id, action: 'UPDATE', before, after: { ...before, ...d } } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'UPDATE', entity: 'schedule', entityId: id, data: d });
      return { ok: true };
    });
  }

  /** Jadwal tidak dihapus fisik agar absensi lama tetap dapat ditelusuri; hanya dinonaktifkan. */
  async deactivateSchedule(u: TenantUser, id: string) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const cur = await tx.teachingSchedule.findUnique({ where: { id } });
      if (!cur) throw new NotFoundException('Jadwal tidak ditemukan');
      await tx.teachingSchedule.update({ where: { id }, data: { isActive: false } });
      await tx.scheduleChange.create({ data: { tenantId: u.tenantId, scheduleId: id, actorId: u.id, action: 'DEACTIVATE', before: { dayOfWeek: cur.dayOfWeek, start: formatMinutes(cur.startMin), end: formatMinutes(cur.endMin) } } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'DEACTIVATE', entity: 'schedule', entityId: id });
      return { ok: true };
    });
  }

  /** Jadwal hari ini beserta status pengisian absensi. */
  async today(u: TenantUser) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const tz = await this.access.timezone(tx, u.tenantId);
      const now = new Date();
      const date = dateInTz(now, tz);
      const dow = isoWeekday(date);
      const hol = await tx.academicCalendar.findFirst({ where: { date: toDbDate(date), isHoliday: true } });
      const sem = await tx.semester.findFirst({ where: { isActive: true } });
      if (!sem) return { date, holiday: hol?.name ?? null, items: [] };
      const teacherId = u.role === 'GURU' ? (u.teacherId ?? 'none') : undefined;
      const rows = await tx.teachingSchedule.findMany({
        where: { semesterId: sem.id, isActive: true, dayOfWeek: dow, ...(teacherId ? { teacherId } : {}) },
        include: scheduleInclude, orderBy: { startMin: 'asc' },
      });
      const sessions = await tx.lessonSession.findMany({ where: { date: toDbDate(date), scheduleId: { in: rows.map((r) => r.id) } }, include: { records: { select: { status: true } } } });
      const bySchedule = new Map(sessions.map((s) => [s.scheduleId, s]));
      const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now).split(':');
      const nowMin = Number(parts[0]) * 60 + Number(parts[1]);
      return {
        date, holiday: hol?.name ?? null,
        items: rows.map((r) => {
          const ses = bySchedule.get(r.id);
          const counts: Record<string, number> = {};
          ses?.records.forEach((x) => { counts[x.status] = (counts[x.status] ?? 0) + 1; });
          const state = ses ? 'TERSIMPAN' : nowMin < r.startMin ? 'BELUM_MULAI' : nowMin <= r.endMin ? 'BERLANGSUNG' : 'BELUM_DIISI';
          return { ...shape(r), state, session: ses ? { id: ses.id, counts } : null };
        }),
      };
    });
  }

  async scheduleChanges(u: TenantUser, scheduleId: string) {
    return this.prisma.forTenant(u.tenantId, (tx) => tx.scheduleChange.findMany({ where: { scheduleId }, orderBy: { createdAt: 'desc' }, take: 100 }));
  }

  // ---------- Wali kelas
  async homerooms(u: TenantUser) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const rows = await tx.homeroomAssignment.findMany({
        include: { class: { select: { id: true, name: true } }, teacher: { include: { user: { select: { fullName: true } } } } },
        orderBy: [{ validTo: { sort: 'asc', nulls: 'first' } }, { validFrom: 'desc' }], take: 300,
      });
      return rows.map((h) => ({
        id: h.id, class: h.class, teacher: { id: h.teacherId, name: h.teacher.user.fullName },
        validFrom: h.validFrom.toISOString().slice(0, 10), validTo: h.validTo ? h.validTo.toISOString().slice(0, 10) : null, active: !h.validTo,
      }));
    });
  }

  async assignHomeroom(u: TenantUser, d: { classId: string; teacherId: string }) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const [cls, teacher] = await Promise.all([
        tx.schoolClass.findUnique({ where: { id: d.classId } }),
        tx.teacherProfile.findUnique({ where: { id: d.teacherId }, include: { user: true } }),
      ]);
      if (!cls) throw new NotFoundException('Kelas tidak ditemukan');
      if (!teacher || !teacher.user.isActive) throw new NotFoundException('Guru tidak ditemukan atau nonaktif');
      const elsewhere = await tx.homeroomAssignment.findFirst({ where: { teacherId: d.teacherId, academicYearId: cls.academicYearId, validTo: null, classId: { not: d.classId } }, include: { class: true } });
      if (elsewhere) throw new ConflictException(`Guru ini sudah menjadi wali kelas ${elsewhere.class.name}. Akhiri penugasan tersebut terlebih dahulu.`);
      const today = toDbDate(dateInTz(new Date(), await this.access.timezone(tx, u.tenantId)));
      await tx.homeroomAssignment.updateMany({ where: { classId: d.classId, validTo: null }, data: { validTo: today } });
      const h = await tx.homeroomAssignment.create({ data: { tenantId: u.tenantId, classId: d.classId, teacherId: d.teacherId, academicYearId: cls.academicYearId, validFrom: today, createdBy: u.id } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'ASSIGN_HOMEROOM', entity: 'homeroom', entityId: h.id, data: d });
      return { id: h.id };
    });
  }

  async endHomeroom(u: TenantUser, id: string) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const today = toDbDate(dateInTz(new Date(), await this.access.timezone(tx, u.tenantId)));
      const r = await tx.homeroomAssignment.updateMany({ where: { id, validTo: null }, data: { validTo: today } });
      if (r.count === 0) throw new NotFoundException('Penugasan aktif tidak ditemukan');
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'END_HOMEROOM', entity: 'homeroom', entityId: id });
      return { ok: true };
    });
  }

  /** Rekomendasi: untuk tiap kelas tanpa wali, guru yang paling banyak mengajar di kelas itu dan belum menjadi wali kelas. */
  async homeroomSuggestions(u: TenantUser) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const year = await this.access.activeYear(tx);
      const sem = await tx.semester.findFirst({ where: { isActive: true } });
      const classes = await tx.schoolClass.findMany({ where: { academicYearId: year.id, homerooms: { none: { validTo: null } } } });
      const taken = new Set((await tx.homeroomAssignment.findMany({ where: { validTo: null, academicYearId: year.id }, select: { teacherId: true } })).map((h) => h.teacherId));
      const out: { class: { id: string; name: string }; teacher: { id: string; name: string } | null; reason: string }[] = [];
      for (const c of classes) {
        const rows = sem ? await tx.teachingSchedule.groupBy({ by: ['teacherId'], where: { classId: c.id, semesterId: sem.id, isActive: true }, _count: { _all: true }, orderBy: { _count: { teacherId: 'desc' } } }) : [];
        const pick = rows.find((r) => !taken.has(r.teacherId));
        if (pick) {
          taken.add(pick.teacherId);
          const t = await tx.teacherProfile.findUnique({ where: { id: pick.teacherId }, include: { user: { select: { fullName: true } } } });
          out.push({ class: { id: c.id, name: c.name }, teacher: { id: pick.teacherId, name: t!.user.fullName }, reason: `Mengajar ${pick._count._all} sesi/minggu di kelas ini` });
        } else out.push({ class: { id: c.id, name: c.name }, teacher: null, reason: 'Belum ada guru yang cocok' });
      }
      return out; // hanya saran; penetapan tetap harus dikonfirmasi lewat POST /homerooms
    });
  }
}
