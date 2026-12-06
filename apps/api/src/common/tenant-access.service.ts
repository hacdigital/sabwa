import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import type { Tx, TenantUser } from './types';
import { isoWeekday, toDbDate } from './lib/time';

const DAY_NAMES = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

/** Aturan akses berbasis kepemilikan data (guru hanya kelasnya, wali kelas hanya kelas binaannya). */
@Injectable()
export class TenantAccess {
  async activeYear(tx: Tx) {
    const y = await tx.academicYear.findFirst({ where: { isActive: true } });
    if (!y) throw new BadRequestException('Belum ada tahun ajaran aktif. Atur di menu Akademik.');
    return y;
  }

  async activeSemester(tx: Tx) {
    const s = await tx.semester.findFirst({ where: { isActive: true } });
    if (!s) throw new BadRequestException('Belum ada semester aktif. Atur di menu Akademik.');
    return s;
  }

  /** Pengaturan sekolah; dibuat dengan nilai bawaan aman bila belum ada. */
  async settings(tx: Tx, tenantId: string) {
    const s = await tx.schoolSettings.findUnique({ where: { tenantId } });
    return s ?? tx.schoolSettings.create({ data: { tenantId } });
  }

  /**
   * Alasan tanggal ini BUKAN hari ajar (null bila hari ajar biasa): libur kalender akademik (libur nasional/sekolah)
   * atau hari yang tidak termasuk hari ajar sekolah (mis. Sabtu dan Minggu). Dipakai absensi, jadwal, dan pengiriman WhatsApp.
   */
  async nonTeachingReason(tx: Tx, tenantId: string, date: string): Promise<string | null> {
    const cal = await tx.academicCalendar.findFirst({ where: { date: toDbDate(date), isHoliday: true } });
    if (cal) return cal.name;
    const s = await this.settings(tx, tenantId);
    const dow = isoWeekday(date);
    return s.teachingDays.includes(dow) ? null : `Hari ${DAY_NAMES[dow]} (bukan hari ajar)`;
  }

  async timezone(tx: Tx, tenantId: string): Promise<string> {
    const t = await tx.tenant.findUnique({ where: { id: tenantId }, select: { timezone: true } });
    return t?.timezone ?? 'Asia/Jakarta';
  }

  async taughtClassIds(tx: Tx, teacherId: string): Promise<string[]> {
    const sem = await tx.semester.findFirst({ where: { isActive: true } });
    if (!sem) return [];
    const rows = await tx.teachingAssignment.findMany({ where: { teacherId, semesterId: sem.id }, select: { classId: true } });
    return [...new Set(rows.map((r) => r.classId))];
  }

  /** Kelas binaan aktif guru (null bila bukan wali kelas). */
  async homeroomClassId(tx: Tx, teacherId: string): Promise<string | null> {
    const h = await tx.homeroomAssignment.findFirst({ where: { teacherId, validTo: null } });
    return h?.classId ?? null;
  }

  /** ADMIN/KEPSEK: semua kelas. GURU: kelas yang diajar + kelas binaan. Mengembalikan null bila tanpa batas. */
  async visibleClassIds(tx: Tx, user: TenantUser): Promise<string[] | null> {
    if (user.role === 'ADMIN' || user.role === 'KEPSEK') return null;
    if (!user.teacherId) return [];
    const ids = new Set(await this.taughtClassIds(tx, user.teacherId));
    const home = await this.homeroomClassId(tx, user.teacherId);
    if (home) ids.add(home);
    return [...ids];
  }

  async assertCanViewClass(tx: Tx, user: TenantUser, classId: string) {
    const ids = await this.visibleClassIds(tx, user);
    if (ids !== null && !ids.includes(classId)) throw new ForbiddenException('Anda tidak punya akses ke kelas ini');
  }

  /** Absensi harian: wali kelas dari kelas tersebut, atau admin. */
  async assertHomeroomOrAdmin(tx: Tx, user: TenantUser, classId: string) {
    if (user.role === 'ADMIN') return;
    if (user.role !== 'GURU' || !user.teacherId) throw new ForbiddenException('Hanya wali kelas yang dapat mengisi absensi harian');
    const home = await this.homeroomClassId(tx, user.teacherId);
    if (home !== classId) throw new ForbiddenException('Anda bukan wali kelas dari kelas ini');
  }

  /** Siswa aktif dalam kelas (pendaftaran aktif). */
  async classStudents(tx: Tx, classId: string) {
    const rows = await tx.enrollment.findMany({
      where: { classId, endedAt: null, student: { deletedAt: null, status: 'AKTIF' } },
      include: { student: { select: { id: true, fullName: true, nis: true, gender: true } } },
    });
    return rows.map((r) => r.student).sort((a, b) => a.fullName.localeCompare(b.fullName, 'id'));
  }
}
