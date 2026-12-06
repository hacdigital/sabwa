import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../common/audit.service';
import { dateInTz, fromDbDate, isoWeekday, isValidDateStr, toDbDate, withinEditWindow } from '../common/lib/time';
import { TenantAccess } from '../common/tenant-access.service';
import type { TenantUser, Tx } from '../common/types';
import { QueueSyncService } from '../notifications/queue.service';
import { PrismaService } from '../prisma/prisma.service';

export type Status = 'HADIR' | 'SAKIT' | 'IZIN' | 'ALPA' | 'TERLAMBAT' | 'DINAS';
export interface RecordInput { studentId: string; status: Status; note?: string }
const STUDENT_STATUSES: Status[] = ['HADIR', 'SAKIT', 'IZIN', 'ALPA', 'TERLAMBAT'];

@Injectable()
export class AttendanceService {
  constructor(private prisma: PrismaService, private audit: AuditService, private access: TenantAccess, private queue: QueueSyncService) {}

  /** Tanggal absensi tidak boleh di masa depan dan harus valid. Mengembalikan tanggal hari ini menurut zona waktu sekolah. */
  private async checkDate(tx: Tx, tenantId: string, date: string) {
    if (!isValidDateStr(date)) throw new BadRequestException('Format tanggal harus YYYY-MM-DD');
    const today = dateInTz(new Date(), await this.access.timezone(tx, tenantId));
    if (date > today) throw new BadRequestException('Absensi tidak dapat diisi untuk tanggal yang belum tiba');
    return today;
  }

  private holiday(tx: Tx, tenantId: string, date: string) {
    return this.access.nonTeachingReason(tx, tenantId, date);
  }

  /** Semua siswa aktif kelas harus diberi status (tidak ada ALPA otomatis); siswa di luar kelas ditolak. */
  private validateRecords(records: RecordInput[], students: { id: string }[]) {
    const ids = new Set(students.map((s) => s.id));
    const seen = new Set<string>();
    for (const r of records) {
      if (!STUDENT_STATUSES.includes(r.status)) throw new BadRequestException(`Status tidak valid: ${r.status}`);
      if (!ids.has(r.studentId)) throw new BadRequestException('Terdapat siswa yang bukan anggota kelas ini');
      if (seen.has(r.studentId)) throw new BadRequestException('Terdapat siswa ganda pada daftar');
      seen.add(r.studentId);
    }
    const missing = students.filter((s) => !seen.has(s.id)).length;
    if (missing > 0) throw new BadRequestException(`${missing} siswa belum diberi status. Tandai semua siswa sebelum menyimpan.`);
  }

  // =============================================================== ABSENSI MAPEL
  private async loadSchedule(tx: Tx, u: TenantUser, scheduleId: string) {
    const sch = await tx.teachingSchedule.findUnique({
      where: { id: scheduleId },
      include: { assignment: { include: { class: true, subject: true, teacher: { include: { user: { select: { fullName: true } } } } } } },
    });
    if (!sch) throw new NotFoundException('Jadwal tidak ditemukan');
    if (u.role === 'GURU' && sch.teacherId !== u.teacherId) throw new ForbiddenException('Jadwal ini bukan milik Anda');
    if (u.role === 'ADMIN' || u.role === 'KEPSEK' || u.role === 'GURU') return sch;
    throw new ForbiddenException();
  }

  async getLesson(u: TenantUser, scheduleId: string, dateIn?: string) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const sch = await this.loadSchedule(tx, u, scheduleId);
      const tz = await this.access.timezone(tx, u.tenantId);
      const date = dateIn ?? dateInTz(new Date(), tz);
      await this.checkDate(tx, u.tenantId, date);
      const session = await tx.lessonSession.findUnique({ where: { scheduleId_date: { scheduleId, date: toDbDate(date) } }, include: { records: true } });
      const students = await this.access.classStudents(tx, sch.classId);
      const rec = new Map((session?.records ?? []).map((r) => [r.studentId, r]));
      const settings = await this.access.settings(tx, u.tenantId);
      const dayMatches = isoWeekday(date) === sch.dayOfWeek;
      return {
        schedule: { id: sch.id, subject: sch.assignment.subject.name, className: sch.assignment.class.name, classId: sch.classId, startMin: sch.startMin, endMin: sch.endMin },
        date, dayMatches, holiday: await this.holiday(tx, u.tenantId, date), sessionId: session?.id ?? null,
        editable: u.role === 'GURU' ? !session || withinEditWindow(session.createdAt, settings.editWindowHours) : u.role === 'ADMIN',
        correctionNeedsReason: u.role === 'ADMIN',
        students: students.map((s) => ({ id: s.id, name: s.fullName, nis: s.nis, status: rec.get(s.id)?.status ?? null, note: rec.get(s.id)?.note ?? null })),
      };
    });
  }

  async saveLesson(u: TenantUser, scheduleId: string, d: { date: string; records: RecordInput[]; reason?: string }) {
    if (u.role !== 'GURU' && u.role !== 'ADMIN') throw new ForbiddenException('Hanya guru pengampu yang dapat mengisi absensi mapel');
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const sch = await this.loadSchedule(tx, u, scheduleId);
      await this.checkDate(tx, u.tenantId, d.date);
      if (!sch.isActive) throw new BadRequestException('Jadwal sudah tidak aktif');
      if (isoWeekday(d.date) !== sch.dayOfWeek) throw new BadRequestException('Tanggal tidak sesuai hari jadwal ini');
      const sem = await tx.semester.findUnique({ where: { id: sch.semesterId } });
      if (!sem || d.date < fromDbDate(sem.startDate) || d.date > fromDbDate(sem.endDate)) throw new BadRequestException('Tanggal di luar periode semester jadwal ini');
      if (await this.holiday(tx, u.tenantId, d.date)) throw new BadRequestException('Tanggal tersebut bukan hari ajar (libur)');

      const students = await this.access.classStudents(tx, sch.classId);
      this.validateRecords(d.records, students);
      const settings = await this.access.settings(tx, u.tenantId);

      let session = await tx.lessonSession.findUnique({ where: { scheduleId_date: { scheduleId, date: toDbDate(d.date) } }, include: { records: true } });
      if (session) {
        if (u.role === 'GURU' && !withinEditWindow(session.createdAt, settings.editWindowHours)) throw new ForbiddenException(`Batas waktu ubah absensi (${settings.editWindowHours} jam) terlewati. Minta koreksi kepada admin.`);
        if (u.role === 'ADMIN' && !d.reason?.trim()) throw new BadRequestException('Koreksi oleh admin wajib menyertakan alasan');
      }
      if (!session) {
        session = await tx.lessonSession.create({
          data: { tenantId: u.tenantId, scheduleId, classId: sch.classId, subjectId: sch.subjectId, teacherId: sch.teacherId, date: toDbDate(d.date), recordedBy: u.id },
          include: { records: true },
        });
      }
      const existing = new Map(session.records.map((r) => [r.studentId, r]));
      let changed = 0;
      for (const r of d.records) {
        const cur = existing.get(r.studentId);
        let id = cur?.id;
        if (!cur) {
          const created = await tx.lessonRecord.create({ data: { tenantId: u.tenantId, sessionId: session.id, studentId: r.studentId, status: r.status, note: r.note || null, updatedBy: u.id } });
          id = created.id; changed++;
        } else if (cur.status !== r.status || (cur.note ?? '') !== (r.note ?? '')) {
          await tx.lessonRecord.update({ where: { id: cur.id }, data: { status: r.status, note: r.note || null, updatedBy: u.id } });
          if (cur.status !== r.status) {
            await tx.attendanceRevision.create({ data: { tenantId: u.tenantId, kind: 'LESSON', recordId: cur.id, fromStatus: cur.status, toStatus: r.status, reason: d.reason ?? null, actorId: u.id } });
          }
          changed++;
        } else continue;
        // antrean notifikasi selalu mengikuti status terbaru, dalam transaksi yang sama
        await this.queue.syncLesson(tx, u.tenantId, { id: id!, studentId: r.studentId, date: d.date, status: r.status });
      }
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: existing.size ? 'CORRECT' : 'CREATE', entity: 'lesson_session', entityId: session.id, data: { date: d.date, changed, reason: d.reason } });
      return { sessionId: session.id, saved: d.records.length, changed, alpa: d.records.filter((r) => r.status === 'ALPA').length };
    });
  }

  // =============================================================== ABSENSI HARIAN (WALI KELAS)
  async getDaily(u: TenantUser, classId: string, dateIn?: string) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      if (u.role === 'GURU') await this.access.assertHomeroomOrAdmin(tx, u, classId);
      const tz = await this.access.timezone(tx, u.tenantId);
      const date = dateIn ?? dateInTz(new Date(), tz);
      await this.checkDate(tx, u.tenantId, date);
      const cls = await tx.schoolClass.findUnique({ where: { id: classId } });
      if (!cls) throw new NotFoundException('Kelas tidak ditemukan');
      const students = await this.access.classStudents(tx, classId);
      const rows = await tx.dailyAttendance.findMany({ where: { classId, date: toDbDate(date) } });
      const byStudent = new Map(rows.map((r) => [r.studentId, r]));
      const settings = await this.access.settings(tx, u.tenantId);
      const first = rows.reduce<Date | null>((a, r) => (!a || r.recordedAt < a ? r.recordedAt : a), null);
      return {
        classId, className: cls.name, date, holiday: await this.holiday(tx, u.tenantId, date),
        editable: u.role === 'ADMIN' ? true : u.role === 'GURU' ? !first || withinEditWindow(first, settings.editWindowHours) : false,
        correctionNeedsReason: u.role === 'ADMIN',
        students: students.map((s) => ({ id: s.id, name: s.fullName, nis: s.nis, status: byStudent.get(s.id)?.status ?? null, note: byStudent.get(s.id)?.note ?? null })),
      };
    });
  }

  async saveDaily(u: TenantUser, d: { classId: string; date: string; records: RecordInput[]; reason?: string }) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      await this.access.assertHomeroomOrAdmin(tx, u, d.classId);
      await this.checkDate(tx, u.tenantId, d.date);
      if (await this.holiday(tx, u.tenantId, d.date)) throw new BadRequestException('Tanggal tersebut bukan hari ajar (libur)');
      const students = await this.access.classStudents(tx, d.classId);
      this.validateRecords(d.records, students);
      const settings = await this.access.settings(tx, u.tenantId);

      const rows = await tx.dailyAttendance.findMany({ where: { classId: d.classId, date: toDbDate(d.date) } });
      const existing = new Map(rows.map((r) => [r.studentId, r]));
      if (rows.length > 0) {
        const first = rows.reduce((a, r) => (r.recordedAt < a ? r.recordedAt : a), rows[0].recordedAt);
        if (u.role === 'GURU' && !withinEditWindow(first, settings.editWindowHours)) throw new ForbiddenException(`Batas waktu ubah absensi (${settings.editWindowHours} jam) terlewati. Minta koreksi kepada admin.`);
        if (u.role === 'ADMIN' && !d.reason?.trim()) throw new BadRequestException('Koreksi oleh admin wajib menyertakan alasan');
      }
      let changed = 0;
      for (const r of d.records) {
        const cur = existing.get(r.studentId);
        let id = cur?.id;
        if (!cur) {
          const created = await tx.dailyAttendance.create({ data: { tenantId: u.tenantId, studentId: r.studentId, classId: d.classId, date: toDbDate(d.date), status: r.status, note: r.note || null, recordedBy: u.id } });
          id = created.id; changed++;
        } else if (cur.status !== r.status || (cur.note ?? '') !== (r.note ?? '')) {
          await tx.dailyAttendance.update({ where: { id: cur.id }, data: { status: r.status, note: r.note || null, updatedBy: u.id } });
          if (cur.status !== r.status) await tx.attendanceRevision.create({ data: { tenantId: u.tenantId, kind: 'DAILY', recordId: cur.id, fromStatus: cur.status, toStatus: r.status, reason: d.reason ?? null, actorId: u.id } });
          changed++;
        } else continue;
        await this.queue.syncDaily(tx, u.tenantId, { id: id!, studentId: r.studentId, date: d.date, status: r.status });
      }
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: rows.length ? 'CORRECT' : 'CREATE', entity: 'daily_attendance', entityId: d.classId, data: { date: d.date, changed, reason: d.reason } });
      return { saved: d.records.length, changed, alpa: d.records.filter((r) => r.status === 'ALPA').length };
    });
  }

  // =============================================================== ABSENSI GURU (ADMIN)
  async getTeachers(u: TenantUser, dateIn?: string) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const date = dateIn ?? dateInTz(new Date(), await this.access.timezone(tx, u.tenantId));
      await this.checkDate(tx, u.tenantId, date);
      const teachers = await tx.teacherProfile.findMany({ where: { user: { isActive: true, deletedAt: null } }, include: { user: { select: { fullName: true } } }, orderBy: { user: { fullName: 'asc' } } });
      const rows = await tx.teacherAttendance.findMany({ where: { date: toDbDate(date) } });
      const by = new Map(rows.map((r) => [r.teacherId, r]));
      // belum dicatat (status null) berbeda dari ALPA
      return { date, holiday: await this.holiday(tx, u.tenantId, date), teachers: teachers.map((t) => ({ id: t.id, name: t.user.fullName, nip: t.nip, status: by.get(t.id)?.status ?? null, note: by.get(t.id)?.note ?? null })) };
    });
  }

  async saveTeachers(u: TenantUser, d: { date: string; records: { teacherId: string; status: Status; note?: string }[]; reason?: string }) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      await this.checkDate(tx, u.tenantId, d.date);
      if (await this.holiday(tx, u.tenantId, d.date)) throw new BadRequestException('Tanggal tersebut bukan hari ajar (libur)');
      let changed = 0;
      for (const r of d.records) {
        const t = await tx.teacherProfile.findUnique({ where: { id: r.teacherId } });
        if (!t) throw new BadRequestException('Terdapat guru yang tidak ditemukan');
        const cur = await tx.teacherAttendance.findUnique({ where: { teacherId_date: { teacherId: r.teacherId, date: toDbDate(d.date) } } });
        if (!cur) {
          await tx.teacherAttendance.create({ data: { tenantId: u.tenantId, teacherId: r.teacherId, date: toDbDate(d.date), status: r.status, note: r.note || null, recordedBy: u.id } });
          changed++;
        } else if (cur.status !== r.status || (cur.note ?? '') !== (r.note ?? '')) {
          if (cur.status !== r.status && !d.reason?.trim()) throw new BadRequestException('Koreksi absensi guru wajib menyertakan alasan');
          await tx.teacherAttendance.update({ where: { id: cur.id }, data: { status: r.status, note: r.note || null, updatedBy: u.id } });
          if (cur.status !== r.status) await tx.attendanceRevision.create({ data: { tenantId: u.tenantId, kind: 'TEACHER', recordId: cur.id, fromStatus: cur.status, toStatus: r.status, reason: d.reason ?? null, actorId: u.id } });
          changed++;
        }
      }
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'RECORD_TEACHERS', entity: 'teacher_attendance', data: { date: d.date, changed, reason: d.reason } });
      return { saved: d.records.length, changed };
    });
  }

  async revisions(u: TenantUser, kind: 'LESSON' | 'DAILY' | 'TEACHER', recordId: string) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const rows = await tx.attendanceRevision.findMany({ where: { kind, recordId }, orderBy: { createdAt: 'desc' }, take: 100 });
      const users = await tx.user.findMany({ where: { id: { in: rows.map((r) => r.actorId) } }, select: { id: true, fullName: true } });
      const name = new Map(users.map((x) => [x.id, x.fullName]));
      return rows.map((r) => ({ id: r.id, from: r.fromStatus, to: r.toStatus, reason: r.reason, by: name.get(r.actorId) ?? '-', at: r.createdAt }));
    });
  }
}
