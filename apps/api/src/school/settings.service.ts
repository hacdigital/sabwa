import { BadRequestException, Injectable } from '@nestjs/common';
import { AuditService } from '../common/audit.service';
import { env } from '../config/env';
import { PlanLimits } from '../common/plan-limits.service';
import { TenantAccess } from '../common/tenant-access.service';
import type { TenantUser } from '../common/types';
import { PrismaService } from '../prisma/prisma.service';

export interface SettingsPatch {
  notificationsEnabled?: boolean; dailyNotifEnabled?: boolean; lessonNotifEnabled?: boolean; digestMode?: boolean;
  sendTime?: string; requireVerifiedPhone?: boolean; maxAttempts?: number; editWindowHours?: number;
  gradeMin?: number; gradeMax?: number; absenceAlertPercent?: number; teachingDays?: number[];
}

@Injectable()
export class SettingsService {
  constructor(private prisma: PrismaService, private audit: AuditService, private access: TenantAccess, private limits: PlanLimits) {}

  async get(u: TenantUser) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const s = await this.access.settings(tx, u.tenantId);
      return { ...s, gradeMin: Number(s.gradeMin), gradeMax: Number(s.gradeMax), whatsappProvider: env.wa.provider };
    });
  }

  async update(u: TenantUser, d: SettingsPatch) {
    if (d.teachingDays && d.teachingDays.length === 0) throw new BadRequestException('Pilih minimal satu hari ajar');
    if (d.gradeMin !== undefined && d.gradeMax !== undefined && d.gradeMin >= d.gradeMax) throw new BadRequestException('Nilai minimum harus lebih kecil dari maksimum');
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const cur = await this.access.settings(tx, u.tenantId);
      if (d.notificationsEnabled === true && !cur.notificationsEnabled) {
        // Notifikasi otomatis tidak boleh aktif sebelum konfigurasi dan uji kirim selesai.
        const sem = await tx.semester.findFirst({ where: { isActive: true } });
        const verified = await tx.parentContact.count({ where: { isVerified: true, waConsent: true } });
        const tested = await tx.auditLog.findFirst({ where: { action: 'WA_TEST_OK' } });
        const problems: string[] = [];
        if (!sem) problems.push('semester aktif belum diatur');
        if (verified === 0) problems.push('belum ada nomor orang tua yang terverifikasi dan menyetujui WhatsApp');
        if (!tested) problems.push('uji kirim WhatsApp belum berhasil (menu Notifikasi › Uji kirim)');
        if (problems.length) throw new BadRequestException(`Notifikasi belum dapat diaktifkan: ${problems.join('; ')}.`);
      }
      const updated = await tx.schoolSettings.update({ where: { tenantId: u.tenantId }, data: { ...d, ...(d.teachingDays ? { teachingDays: [...new Set(d.teachingDays)].sort() } : {}) } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'UPDATE_SETTINGS', entity: 'school_settings', entityId: u.tenantId, data: d });
      return { ...updated, gradeMin: Number(updated.gradeMin), gradeMax: Number(updated.gradeMax) };
    });
  }

  async profile(u: TenantUser) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const t = await tx.tenant.findUnique({ where: { id: u.tenantId }, select: { id: true, name: true, slug: true, npsn: true, address: true, phone: true, timezone: true } });
      const sub = await this.limits.currentPlan(tx, u.tenantId);
      const students = await tx.studentProfile.count({ where: { deletedAt: null, status: 'AKTIF' } });
      const users = await tx.user.count({ where: { deletedAt: null, isActive: true } });
      const waUsed = await this.limits.waUsageThisMonth(tx);
      return {
        ...t,
        subscription: sub ? { plan: sub.plan.name, status: sub.status, trialEndsAt: sub.trialEndsAt, currentPeriodEnd: sub.currentPeriodEnd, maxStudents: sub.plan.maxStudents, maxUsers: sub.plan.maxUsers, waQuotaMonthly: sub.plan.waQuotaMonthly } : null,
        usage: { students, users, waThisMonth: waUsed },
      };
    });
  }

  async updateProfile(u: TenantUser, d: { name?: string; npsn?: string; address?: string; phone?: string }) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      await tx.tenant.update({ where: { id: u.tenantId }, data: d });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'UPDATE_PROFILE', entity: 'tenant', entityId: u.tenantId, data: d });
      return { ok: true };
    });
  }

  /** Daftar periksa kesiapan sekolah sebelum menyalakan notifikasi. Semua angka dihitung dari database. */
  async onboarding(u: TenantUser) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const [tenant, year, sem, teachers, classes, subjects, students, contacts, verified, homerooms, schedules, settings, tested] = await Promise.all([
        tx.tenant.findUnique({ where: { id: u.tenantId } }),
        tx.academicYear.findFirst({ where: { isActive: true } }),
        tx.semester.findFirst({ where: { isActive: true } }),
        tx.teacherProfile.count(),
        tx.schoolClass.count(),
        tx.subject.count(),
        tx.studentProfile.count({ where: { deletedAt: null } }),
        tx.parentContact.count(),
        tx.parentContact.count({ where: { isVerified: true, waConsent: true } }),
        tx.homeroomAssignment.count({ where: { validTo: null } }),
        tx.teachingSchedule.count({ where: { isActive: true } }),
        this.access.settings(tx, u.tenantId),
        tx.auditLog.findFirst({ where: { action: 'WA_TEST_OK' } }),
      ]);
      const items = [
        { key: 'profile', label: 'Profil sekolah dilengkapi', done: !!(tenant?.name && tenant.address && tenant.phone), detail: 'Nama, alamat, dan telepon' },
        { key: 'year', label: 'Tahun ajaran aktif', done: !!year, detail: year?.name ?? 'Belum diatur' },
        { key: 'semester', label: 'Semester aktif', done: !!sem, detail: sem?.name ?? 'Belum diatur' },
        { key: 'teachers', label: 'Guru terdaftar', done: teachers > 0, detail: `${teachers} guru` },
        { key: 'classes', label: 'Kelas dibuat', done: classes > 0, detail: `${classes} kelas` },
        { key: 'subjects', label: 'Mata pelajaran dibuat', done: subjects > 0, detail: `${subjects} mapel` },
        { key: 'students', label: 'Siswa terdaftar', done: students > 0, detail: `${students} siswa` },
        { key: 'contacts', label: 'Kontak orang tua ditambahkan', done: contacts > 0, detail: `${contacts} kontak` },
        { key: 'homeroom', label: 'Wali kelas ditetapkan', done: homerooms > 0, detail: `${homerooms} wali kelas aktif` },
        { key: 'schedules', label: 'Jadwal mengajar dibuat', done: schedules > 0, detail: `${schedules} sesi/minggu` },
        { key: 'verified', label: 'Nomor orang tua terverifikasi', done: verified > 0, detail: `${verified} dari ${contacts} kontak` },
        { key: 'wa', label: 'Uji kirim WhatsApp berhasil', done: !!tested, detail: env.wa.provider === 'mock' ? 'Penyedia masih mode uji (mock)' : `Penyedia: ${env.wa.provider}` },
        { key: 'enabled', label: 'Notifikasi otomatis diaktifkan', done: settings.notificationsEnabled, detail: settings.notificationsEnabled ? 'Aktif' : 'Nonaktif' },
      ];
      return { items, doneCount: items.filter((i) => i.done).length, total: items.length };
    });
  }
}
