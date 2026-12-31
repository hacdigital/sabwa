import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { env } from '../config/env';
import type { ReportMeta } from './report';
import { GradesService } from '../grades/grades.service';
import { dateInTz, isValidDateStr, toDbDate } from '../common/lib/time';
import { TenantAccess } from '../common/tenant-access.service';
import type { TenantUser, Tx } from '../common/types';
import { PrismaService } from '../prisma/prisma.service';

export interface AttFilter { from?: string; to?: string; classId?: string; studentId?: string; subjectId?: string; type?: 'daily' | 'lesson' }
const n = (v: unknown) => Number(v ?? 0);
const pct = (a: number, b: number) => (b === 0 ? null : Math.round((a / b) * 1000) / 10);

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService, private access: TenantAccess, private grades: GradesService) {}

  /** Periode bawaan: awal bulan berjalan s.d. hari ini (zona waktu sekolah). Menolak rentang > 366 hari. */
  private async period(tx: Tx, tenantId: string, from?: string, to?: string) {
    const tz = await this.access.timezone(tx, tenantId);
    const today = dateInTz(new Date(), tz);
    const f = from ?? today.slice(0, 8) + '01';
    const t = to ?? today;
    if (!isValidDateStr(f) || !isValidDateStr(t)) throw new BadRequestException('Format tanggal harus YYYY-MM-DD');
    if (f > t) throw new BadRequestException('Tanggal awal harus sebelum tanggal akhir');
    if ((toDbDate(t).getTime() - toDbDate(f).getTime()) / 86400000 > 366) throw new BadRequestException('Rentang maksimal 366 hari');
    return { from: f, to: t, today, tz };
  }

  async meta(u: TenantUser, filter: { semesterId: string } | { from: string; to: string }, scope: string, classId?: string): Promise<ReportMeta> {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const school = await tx.tenant.findUniqueOrThrow({
        where: { id: u.tenantId }, select: { name: true, npsn: true, timezone: true },
      });
      const schoolClass = classId && await tx.schoolClass.findFirst({
        where: { id: classId, tenantId: u.tenantId }, select: { name: true },
      });
      // Hanya tampilkan semester jika mencakup seluruh periode absensi.
      const semester = await tx.semester.findFirst({
        where: { tenantId: u.tenantId, ...('semesterId' in filter ? { id: filter.semesterId } : {
          startDate: { lte: toDbDate(filter.from) }, endDate: { gte: toDbDate(filter.to) },
        }) },
        include: { academicYear: { select: { name: true } } },
      });
      const period = 'from' in filter ? { startDate: toDbDate(filter.from), endDate: toDbDate(filter.to) } : semester;
      if (!period) throw new BadRequestException('Semester tidak ditemukan');
      const date = new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', dateStyle: 'long' });
      const stamp = new Intl.DateTimeFormat('id-ID', {
        timeZone: school.timezone, day: 'numeric', month: 'long', year: 'numeric',
        hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
      }).format(new Date());
      return {
        brand: env.appName, school: school.name, npsn: school.npsn,
        scope: schoolClass ? 'Kelas ' + schoolClass.name : scope,
        semester: semester ? [(/^semester\b/i.test(semester.name) ? '' : 'Semester'), semester.name, semester.academicYear.name].filter(Boolean).join(' ') : '',
        period: date.formatRange(period.startDate, period.endDate),
        exported: 'Diekspor oleh ' + u.fullName + '   ·   ' + stamp,
      };
    });
  }

  // ======================================================== REKAP ABSENSI SISWA
  async studentAttendance(u: TenantUser, f: AttFilter) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const p = await this.period(tx, u.tenantId, f.from, f.to);
      const type = f.type ?? 'daily';
      const visible = await this.access.visibleClassIds(tx, u);
      if (f.classId && visible && !visible.includes(f.classId)) throw new ForbiddenException('Anda tidak punya akses ke kelas ini');

      const home = u.role === 'GURU' && u.teacherId ? await this.access.homeroomClassId(tx, u.teacherId) : null;
      if (u.role === 'GURU' && type === 'daily' && f.classId !== undefined && f.classId !== home) throw new ForbiddenException('Rekap harian hanya untuk wali kelas');
      const classCond = f.classId ? Prisma.sql`AND c.id = ${f.classId}::uuid` : visible ? Prisma.sql`AND c.id = ANY(${visible}::uuid[])` : Prisma.empty;
      const studentCond = f.studentId ? Prisma.sql`AND s.id = ${f.studentId}::uuid` : Prisma.empty;
      const from = toDbDate(p.from); const to = toDbDate(p.to);

      let rows: any[];
      if (type === 'daily') {
        const guruCond = u.role === 'GURU' ? (home ? Prisma.sql`AND c.id = ${home}::uuid` : Prisma.sql`AND false`) : Prisma.empty;
        rows = await tx.$queryRaw(Prisma.sql`
          SELECT s.id, s.full_name AS name, s.nis, c.name AS class_name,
            count(*) FILTER (WHERE a.status = 'HADIR') AS hadir, count(*) FILTER (WHERE a.status = 'TERLAMBAT') AS terlambat,
            count(*) FILTER (WHERE a.status = 'SAKIT') AS sakit, count(*) FILTER (WHERE a.status = 'IZIN') AS izin,
            count(*) FILTER (WHERE a.status = 'ALPA') AS alpa, count(*) AS total
          FROM daily_attendance a JOIN student_profiles s ON s.id = a.student_id JOIN school_classes c ON c.id = a.class_id
          WHERE a.date BETWEEN ${from} AND ${to} ${classCond} ${studentCond} ${guruCond}
          GROUP BY s.id, s.full_name, s.nis, c.name ORDER BY c.name, s.full_name`);
      } else {
        const subjectCond = f.subjectId ? Prisma.sql`AND ls.subject_id = ${f.subjectId}::uuid` : Prisma.empty;
        const guruCond = u.role === 'GURU'
          ? (home ? Prisma.sql`AND (ls.teacher_id = ${u.teacherId}::uuid OR c.id = ${home}::uuid)` : Prisma.sql`AND ls.teacher_id = ${u.teacherId}::uuid`)
          : Prisma.empty;
        rows = await tx.$queryRaw(Prisma.sql`
          SELECT s.id, s.full_name AS name, s.nis, c.name AS class_name,
            count(*) FILTER (WHERE r.status = 'HADIR') AS hadir, count(*) FILTER (WHERE r.status = 'TERLAMBAT') AS terlambat,
            count(*) FILTER (WHERE r.status = 'SAKIT') AS sakit, count(*) FILTER (WHERE r.status = 'IZIN') AS izin,
            count(*) FILTER (WHERE r.status = 'ALPA') AS alpa, count(*) AS total
          FROM lesson_records r JOIN lesson_sessions ls ON ls.id = r.session_id
            JOIN student_profiles s ON s.id = r.student_id JOIN school_classes c ON c.id = ls.class_id
          WHERE ls.date BETWEEN ${from} AND ${to} ${classCond} ${studentCond} ${subjectCond} ${guruCond}
          GROUP BY s.id, s.full_name, s.nis, c.name ORDER BY c.name, s.full_name`);
      }
      const items = rows.map((r) => {
        const hadir = n(r.hadir) + n(r.terlambat);
        return { studentId: r.id, name: r.name, nis: r.nis, className: r.class_name, hadir: n(r.hadir), terlambat: n(r.terlambat), sakit: n(r.sakit), izin: n(r.izin), alpa: n(r.alpa), total: n(r.total), percent: pct(hadir, n(r.total)) };
      });
      const totals = { hadir: 0, sakit: 0, izin: 0, alpa: 0, total: 0 };
      for (const r of items) { totals.hadir += r.hadir + r.terlambat; totals.sakit += r.sakit; totals.izin += r.izin; totals.alpa += r.alpa; totals.total += r.total; }
      return { type, period: { from: p.from, to: p.to, timezone: p.tz }, items, totals: { ...totals, percent: pct(totals.hadir, totals.total) } };
    });
  }

  // ======================================================== REKAP ABSENSI GURU
  async teacherAttendance(u: TenantUser, f: { from?: string; to?: string; teacherId?: string; status?: string }) {
    if (u.role !== 'ADMIN' && u.role !== 'KEPSEK') throw new ForbiddenException();
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const p = await this.period(tx, u.tenantId, f.from, f.to);
      const rows = await tx.teacherAttendance.groupBy({
        by: ['teacherId', 'status'], _count: { _all: true },
        where: { date: { gte: toDbDate(p.from), lte: toDbDate(p.to) }, ...(f.teacherId ? { teacherId: f.teacherId } : {}), ...(f.status ? { status: f.status as any } : {}) },
      });
      const teachers = await tx.teacherProfile.findMany({ where: { ...(f.teacherId ? { id: f.teacherId } : {}) }, include: { user: { select: { fullName: true } } }, orderBy: { user: { fullName: 'asc' } } });
      const items = teachers.map((t) => {
        const c: Record<string, number> = {};
        rows.filter((r) => r.teacherId === t.id).forEach((r) => { c[r.status] = r._count._all; });
        const total = Object.values(c).reduce((a, b) => a + b, 0);
        return {
          teacherId: t.id, name: t.user.fullName, nip: t.nip, hadir: c.HADIR ?? 0,
          sakit: c.SAKIT ?? 0, izin: c.IZIN ?? 0, alpa: c.ALPA ?? 0, dinas: c.DINAS ?? 0,
          terlambat: c.TERLAMBAT ?? 0, total, percent: pct((c.HADIR ?? 0) + (c.DINAS ?? 0), total),
        };
      }).filter((i) => !f.status || i.total > 0);
      return { period: { from: p.from, to: p.to, timezone: p.tz }, items };
    });
  }

  // ======================================================== REKAP NILAI
  async gradeRecap(u: TenantUser, f: { classId: string; subjectId?: string }) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const visible = await this.access.visibleClassIds(tx, u);
      if (visible && !visible.includes(f.classId)) throw new ForbiddenException('Anda tidak punya akses ke kelas ini');
      const sem = await this.access.activeSemester(tx);
      const assignments = await tx.teachingAssignment.findMany({
        where: { classId: f.classId, semesterId: sem.id, ...(f.subjectId ? { subjectId: f.subjectId } : {}), ...(u.role === 'GURU' && u.teacherId ? { OR: [{ teacherId: u.teacherId }, { class: { homerooms: { some: { teacherId: u.teacherId, validTo: null } } } }] } : {}) },
        include: { subject: true },
      });
      return { assignments: assignments.map((a) => ({ id: a.id, subject: a.subject.name })), semester: sem.name, semesterId: sem.id };
    }).then(async (base) => {
      const sheets = await Promise.all(base.assignments.map((a) => this.grades.sheet(u, a.id)));
      const students = new Map<string, { id: string; name: string; nis: string | null; finals: Record<string, number | null> }>();
      sheets.forEach((sh, i) => sh.students.forEach((s) => {
        const cur = students.get(s.id) ?? { id: s.id, name: s.name, nis: s.nis, finals: {} };
        cur.finals[base.assignments[i].subject] = s.final;
        students.set(s.id, cur);
      }));
      const subjects = base.assignments.map((a) => a.subject);
      const items = [...students.values()].map((s) => {
        const vals = subjects.map((x) => s.finals[x]).filter((v): v is number => v !== null && v !== undefined);
        return { ...s, average: vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100 : null };
      });
      return { semester: base.semester, semesterId: base.semesterId, subjects, items };
    });
  }

  // ======================================================== DASBOR
  async dashboard(u: TenantUser) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const settings = await this.access.settings(tx, u.tenantId);
      const tz = await this.access.timezone(tx, u.tenantId);
      const today = dateInTz(new Date(), tz);
      const d = toDbDate(today);

      const dailyToday = async (classIds?: string[] | null) => {
        const rows = await tx.dailyAttendance.groupBy({ by: ['status'], _count: { _all: true }, where: { date: d, ...(classIds ? { classId: { in: classIds } } : {}) } });
        const c: Record<string, number> = {};
        rows.forEach((r) => { c[r.status] = r._count._all; });
        const expected = await tx.enrollment.count({ where: { endedAt: null, student: { deletedAt: null, status: 'AKTIF' }, ...(classIds ? { classId: { in: classIds } } : {}) } });
        const recorded = Object.values(c).reduce((a, b) => a + b, 0);
        return { counts: c, recorded, expected, notRecorded: Math.max(0, expected - recorded) };
      };

      if (u.role === 'GURU') {
        const sem = await tx.semester.findFirst({ where: { isActive: true } });
        const assignments = sem && u.teacherId ? await tx.teachingAssignment.findMany({ where: { teacherId: u.teacherId, semesterId: sem.id }, include: { class: true, subject: true, categories: true } }) : [];
        const dow = ((new Date(today + 'T00:00:00Z').getUTCDay() + 6) % 7) + 1;
        const schedules = sem && u.teacherId ? await tx.teachingSchedule.findMany({ where: { teacherId: u.teacherId, semesterId: sem.id, isActive: true, dayOfWeek: dow }, select: { id: true } }) : [];
        const recorded = await tx.lessonSession.count({ where: { date: d, scheduleId: { in: schedules.map((s) => s.id) } } });
        const home = u.teacherId ? await this.access.homeroomClassId(tx, u.teacherId) : null;
        const homeInfo = home ? { classId: home, className: (await tx.schoolClass.findUnique({ where: { id: home } }))?.name, today: await dailyToday([home]) } : null;
        return {
          role: 'GURU', date: today,
          todaySessions: schedules.length, recordedSessions: recorded,
          classes: new Set(assignments.map((a) => a.classId)).size, subjects: new Set(assignments.map((a) => a.subjectId)).size,
          grading: assignments.map((a) => ({ assignmentId: a.id, className: a.class.name, subject: a.subject.name, components: a.categories.length, weightsTotal: a.categories.reduce((x, c) => x + Number(c.weight), 0) })),
          homeroom: homeInfo,
        };
      }

      const [teachers, students, classes, subjects] = await Promise.all([
        tx.teacherProfile.count({ where: { user: { isActive: true, deletedAt: null } } }),
        tx.studentProfile.count({ where: { deletedAt: null, status: 'AKTIF' } }),
        tx.schoolClass.count({ where: { academicYear: { isActive: true } } }),
        tx.subject.count(),
      ]);
      const daily = await dailyToday(null);
      const tAtt = await tx.teacherAttendance.groupBy({ by: ['status'], _count: { _all: true }, where: { date: d } });
      const teacherToday: Record<string, number> = {};
      tAtt.forEach((r) => { teacherToday[r.status] = r._count._all; });
      const teacherRecorded = Object.values(teacherToday).reduce((a, b) => a + b, 0);
      const notif = await tx.notificationQueue.groupBy({ by: ['status'], _count: { _all: true }, where: { forDate: d } });
      const notifToday: Record<string, number> = {};
      notif.forEach((r) => { notifToday[r.status] = r._count._all; });

      // sesi hari ini yang waktunya sudah lewat tetapi absensinya belum diisi
      const sem = await tx.semester.findFirst({ where: { isActive: true } });
      const dow = ((new Date(today + 'T00:00:00Z').getUTCDay() + 6) % 7) + 1;
      const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()).split(':');
      const nowMin = Number(parts[0]) * 60 + Number(parts[1]);
      const sched = sem ? await tx.teachingSchedule.findMany({
        where: { semesterId: sem.id, isActive: true, dayOfWeek: dow }, include: { assignment: { include: { teacher: { include: { user: { select: { fullName: true } } } }, class: true, subject: true } } },
      }) : [];
      const done = new Set((await tx.lessonSession.findMany({ where: { date: d }, select: { scheduleId: true } })).map((x) => x.scheduleId));
      const unfinished = sched.filter((s) => s.endMin < nowMin && !done.has(s.id)).map((s) => ({ teacher: s.assignment.teacher.user.fullName, className: s.assignment.class.name, subject: s.assignment.subject.name }));

      const base = {
        date: today, counts: { teachers, students, classes, subjects }, studentsToday: daily,
        teachersToday: { counts: teacherToday, recorded: teacherRecorded, notRecorded: Math.max(0, teachers - teacherRecorded) },
        lessonsToday: { scheduled: sched.length, recorded: done.size, unfinished: unfinished.slice(0, 20), unfinishedCount: unfinished.length },
        notificationsToday: notifToday,
      };

      if (u.role === 'ADMIN') {
        const logs = await tx.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 8 });
        const actors = await tx.user.findMany({ where: { id: { in: logs.map((l) => l.actorId).filter((x): x is string => !!x) } }, select: { id: true, fullName: true } });
        const an = new Map(actors.map((a) => [a.id, a.fullName]));
        const adminTrend = await tx.$queryRaw<{ date: Date; hadir: bigint; total: bigint }[]>`
          SELECT date, count(*) FILTER (WHERE status IN ('HADIR','TERLAMBAT')) AS hadir, count(*) AS total
          FROM daily_attendance WHERE date >= ${new Date(d.getTime() - 13 * 86400000)} AND date <= ${d} GROUP BY date ORDER BY date`;
        return { role: 'ADMIN', ...base, trend: adminTrend.map((t) => ({ date: t.date.toISOString().slice(0, 10), percent: pct(n(t.hadir), n(t.total)), total: n(t.total) })), activity: logs.map((l) => ({ action: l.action, entity: l.entity, by: l.actorId ? an.get(l.actorId) ?? '-' : 'Sistem', at: l.createdAt })) };
      }

      // KEPSEK
      const since = new Date(d.getTime() - 29 * 86400000);
      const trend = await tx.$queryRaw<{ date: Date; hadir: bigint; total: bigint }[]>`
        SELECT date, count(*) FILTER (WHERE status IN ('HADIR','TERLAMBAT')) AS hadir, count(*) AS total
        FROM daily_attendance WHERE date >= ${new Date(d.getTime() - 13 * 86400000)} AND date <= ${d} GROUP BY date ORDER BY date`;
      const byClass = await tx.$queryRaw<{ name: string; absent: bigint; total: bigint }[]>`
        SELECT c.name, count(*) FILTER (WHERE a.status IN ('SAKIT','IZIN','ALPA')) AS absent, count(*) AS total
        FROM daily_attendance a JOIN school_classes c ON c.id = a.class_id WHERE a.date >= ${since} AND a.date <= ${d} GROUP BY c.name`;
      const topStudents = await tx.$queryRaw<{ id: string; name: string; class_name: string; alpa: bigint; absent: bigint; total: bigint }[]>`
        SELECT s.id, s.full_name AS name, c.name AS class_name, count(*) FILTER (WHERE a.status = 'ALPA') AS alpa,
               count(*) FILTER (WHERE a.status IN ('SAKIT','IZIN','ALPA')) AS absent, count(*) AS total
        FROM daily_attendance a JOIN student_profiles s ON s.id = a.student_id JOIN school_classes c ON c.id = a.class_id
        WHERE a.date >= ${since} AND a.date <= ${d} GROUP BY s.id, s.full_name, c.name
        HAVING count(*) FILTER (WHERE a.status IN ('SAKIT','IZIN','ALPA')) > 0 ORDER BY alpa DESC, absent DESC LIMIT 10`;
      const alert = settings.absenceAlertPercent;
      return {
        role: 'KEPSEK', ...base, alertPercent: alert,
        trend: trend.map((t) => ({ date: t.date.toISOString().slice(0, 10), percent: pct(n(t.hadir), n(t.total)), total: n(t.total) })),
        classesHighAbsence: byClass.map((c) => ({ className: c.name, percent: pct(n(c.absent), n(c.total)) ?? 0, total: n(c.total) })).filter((c) => c.percent >= alert).sort((a, b) => b.percent - a.percent).slice(0, 8),
        studentsHighAbsence: topStudents.map((s) => ({ studentId: s.id, name: s.name, className: s.class_name, alpa: n(s.alpa), absent: n(s.absent), total: n(s.total) })),
      };
    });
  }
}
