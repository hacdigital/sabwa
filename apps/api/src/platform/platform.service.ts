import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import ExcelJS from 'exceljs';
import { AuditService } from '../common/audit.service';
import { JwtAuthGuard } from '../common/guards';
import { safeCell } from '../common/lib/csv';
import { generateTempPassword, passwordProblem } from '../common/lib/password';
import { SEMESTER_MONTHS, addMonths, billingState, renewalStart } from '../common/lib/service-period';
import type { AuthUser, TenantUser } from '../common/types';
import { normalizeIdPhone } from '../common/lib/phone';
import { env } from '../config/env';
import { DeliveryService } from '../notifications/delivery.service';
import { PeopleService } from '../school/people.service';
import { AcademicService } from '../school/academic.service';
import type { TenantDto, TenantPatchDto } from './tenant.dto';
import { SystemPrismaService } from '../prisma/prisma.service';

const DAY = 86_400_000;
const num = (v: unknown) => Number(v ?? 0);
const dstr = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : '');
const dts = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 16).replace('T', ' ') : '');

interface PeriodRow { startsAt: Date; endsAt: Date; kind: string; amountIdr: number | null; note: string | null; createdAt: Date }

/**
 * Modul super admin (pengelola platform). Memakai klien sistem (BYPASS RLS) untuk mengelola SEMUA sekolah:
 * aktivasi/perpanjangan/penonaktifan, akun pengguna sekolah, dan laporan lengkap per sekolah.
 * Aturan penting: sistem TIDAK pernah menonaktifkan sekolah sendiri. Hanya tindakan eksplisit pengelola.
 */
@Injectable()
export class PlatformService {
  constructor(private sys: SystemPrismaService, private audit: AuditService, private guard: JwtAuthGuard, private delivery: DeliveryService, private people: PeopleService, private academic: AcademicService) {}

  /** Super admin bertindak sebagai ADMIN sekolah tertentu untuk operasi data sekolah (semua tercatat atas nama super admin). */
  private asAdmin(actor: AuthUser, tenantId: string): TenantUser {
    return { ...actor, tenantId, role: 'ADMIN', teacherId: null, mustChangePassword: false, support: true };
  }

  // ------------------------------------------------------------ util status
  private async periodsOf(ids?: string[]): Promise<Map<string, PeriodRow[]>> {
    const rows: any[] = await this.sys.servicePeriod.findMany({ where: ids ? { tenantId: { in: ids } } : undefined, orderBy: { endsAt: 'desc' } });
    const m = new Map<string, PeriodRow[]>();
    for (const r of rows) { if (!m.has(r.tenantId)) m.set(r.tenantId, []); m.get(r.tenantId)!.push(r); }
    return m;
  }

  private serviceView(isActive: boolean, periods: PeriodRow[] = []) {
    const latest = periods[0];
    const b = billingState({ isActive, hasPeriod: periods.length > 0, endsAt: latest?.endsAt ?? null });
    let progress: number | null = null;
    if (latest) { const total = latest.endsAt.getTime() - latest.startsAt.getTime(); progress = Math.max(0, Math.min(100, Math.round(((Date.now() - latest.startsAt.getTime()) / total) * 100))); }
    return { state: b.state, level: b.level, daysLeft: b.daysLeft, serviceStart: latest?.startsAt ?? null, serviceEnd: latest?.endsAt ?? null, progress, activatedAt: periods.length ? periods[periods.length - 1].startsAt : null, renewals: Math.max(0, periods.length - 1) };
  }

  private async counts(): Promise<Map<string, { users: number; teachers: number; students: number; classes: number }>> {
    const rows = await this.sys.$queryRaw<{ tenant_id: string; users: bigint; teachers: bigint; students: bigint; classes: bigint }[]>`
      SELECT t.id AS tenant_id,
        (SELECT count(*) FROM users u WHERE u.tenant_id = t.id AND u.deleted_at IS NULL) AS users,
        (SELECT count(*) FROM users u WHERE u.tenant_id = t.id AND u.deleted_at IS NULL AND u.role = 'GURU') AS teachers,
        (SELECT count(*) FROM student_profiles s WHERE s.tenant_id = t.id AND s.deleted_at IS NULL AND s.status = 'AKTIF') AS students,
        (SELECT count(*) FROM school_classes c JOIN academic_years y ON y.id = c.academic_year_id AND y.is_active WHERE c.tenant_id = t.id) AS classes
      FROM tenants t`;
    return new Map(rows.map((r) => [r.tenant_id, { users: num(r.users), teachers: num(r.teachers), students: num(r.students), classes: num(r.classes) }]));
  }

  private async mustTenant(id: string) {
    const t = await this.sys.tenant.findUnique({ where: { id } });
    if (!t) throw new NotFoundException('Sekolah tidak ditemukan');
    return t;
  }

  // ------------------------------------------------------------ ringkasan
  async overview() {
    const [tenants, periods, counts] = await Promise.all([this.sys.tenant.findMany({ orderBy: { name: 'asc' } }), this.periodsOf(), this.counts()]);
    const rows = tenants.map((t) => ({ t, v: this.serviceView(t.isActive, periods.get(t.id)), c: counts.get(t.id) ?? { users: 0, teachers: 0, students: 0, classes: 0 } }));
    const by = (s: string) => rows.filter((r) => r.v.state === s).length;
    const sum = (k: 'users' | 'teachers' | 'students' | 'classes') => rows.reduce((a, r) => a + r.c[k], 0);

    const [att, attSchool, regWeekly, income, regNew, regTotal, pending, failed24h, sentMonth] = await Promise.all([
      this.sys.$queryRaw<{ d: string; present: bigint; total: bigint }[]>`
        SELECT date::text AS d, count(*) FILTER (WHERE status IN ('HADIR','TERLAMBAT')) AS present, count(*) AS total
        FROM daily_attendance WHERE date >= current_date - 21 GROUP BY date ORDER BY date`,
      this.sys.$queryRaw<{ tenant_id: string; present: bigint; total: bigint }[]>`
        SELECT tenant_id, count(*) FILTER (WHERE status IN ('HADIR','TERLAMBAT')) AS present, count(*) AS total
        FROM daily_attendance WHERE date >= current_date - 30 GROUP BY tenant_id`,
      this.sys.$queryRaw<{ w: string; n: bigint }[]>`
        SELECT date_trunc('week', created_at)::date::text AS w, count(*) AS n FROM school_registrations
        WHERE created_at >= now() - interval '8 weeks' GROUP BY 1 ORDER BY 1`,
      this.sys.$queryRaw<{ m: string; amount: bigint }[]>`
        SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS m, coalesce(sum(amount_idr), 0) AS amount FROM service_periods
        WHERE created_at >= date_trunc('month', now()) - interval '5 months' GROUP BY 1 ORDER BY 1`,
      this.sys.schoolRegistration.count({ where: { status: 'BARU' } }),
      this.sys.schoolRegistration.count(),
      this.sys.notificationQueue.count({ where: { status: { in: ['PENDING', 'PROCESSING'] } } }),
      this.sys.notificationQueue.count({ where: { status: 'FAILED', updatedAt: { gte: new Date(Date.now() - DAY) } } }),
      this.sys.notificationQueue.count({ where: { status: { in: ['SENT', 'DELIVERED'] }, sentAt: { gte: new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)) } } }),
    ]);

    const rate = (p: bigint, t: bigint) => (num(t) ? Math.round((num(p) / num(t)) * 1000) / 10 : null);
    const urgency: Record<string, number> = { PERLU_KONFIRMASI: 0, JATUH_TEMPO: 1, SEGERA_BERAKHIR: 2, MENUNGGU_AKTIVASI: 3 };
    return {
      kpi: {
        schools: rows.length, active: rows.filter((r) => r.t.isActive).length, pending: by('MENUNGGU_AKTIVASI'), inactive: by('NONAKTIF'),
        expiringSoon: by('SEGERA_BERAKHIR'), needsAction: by('PERLU_KONFIRMASI') + by('JATUH_TEMPO'),
        users: sum('users'), teachers: sum('teachers'), students: sum('students'), classes: sum('classes'),
        registrationsNew: regNew, registrationsTotal: regTotal,
      },
      states: ['AKTIF', 'SEGERA_BERAKHIR', 'JATUH_TEMPO', 'PERLU_KONFIRMASI', 'MENUNGGU_AKTIVASI', 'NONAKTIF'].map((s) => ({ state: s, count: by(s) })),
      attendanceTrend: att.map((r) => ({ date: r.d, rate: rate(r.present, r.total), total: num(r.total) })),
      schoolAttendance: attSchool.map((r) => ({ tenantId: r.tenant_id, name: tenants.find((t) => t.id === r.tenant_id)?.name ?? '-', rate: rate(r.present, r.total) })).sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0)),
      studentsPerSchool: rows.map((r) => ({ tenantId: r.t.id, name: r.t.name, students: r.c.students, teachers: r.c.teachers })),
      registrationsWeekly: regWeekly.map((r) => ({ week: r.w, count: num(r.n) })),
      income: income.map((r) => ({ month: r.m, amount: num(r.amount) })),
      attention: rows.filter((r) => r.v.state in urgency).map((r) => ({ tenantId: r.t.id, name: r.t.name, state: r.v.state, level: r.v.level, daysLeft: r.v.daysLeft, endsAt: r.v.serviceEnd }))
        .sort((a, b) => urgency[a.state] - urgency[b.state] || (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999)),
      system: { queuePending: pending, failedLast24h: failed24h, whatsappSentThisMonth: sentMonth },
    };
  }

  // ------------------------------------------------------------ sekolah
  async tenants(q?: string) {
    const rows = await this.sys.tenant.findMany({
      where: q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { slug: { contains: q, mode: 'insensitive' } }, { npsn: { contains: q } }] } : {},
      orderBy: { createdAt: 'desc' }, take: 500,
    });
    const [periods, counts, regs] = await Promise.all([
      this.periodsOf(rows.map((r) => r.id)), this.counts(),
      this.sys.schoolRegistration.findMany({ where: { tenantId: { in: rows.map((r) => r.id) } }, select: { tenantId: true, picName: true, picWhatsapp: true, picEmail: true } }),
    ]);
    const pic = new Map(regs.map((r: any) => [r.tenantId as string, r]));
    return rows.map((t) => ({
      id: t.id, name: t.name, slug: t.slug, npsn: t.npsn, phone: t.phone, isActive: t.isActive, createdAt: t.createdAt, waStatus: t.waStatus,
      ...this.serviceView(t.isActive, periods.get(t.id)), usage: counts.get(t.id) ?? { users: 0, teachers: 0, students: 0, classes: 0 },
      pic: pic.get(t.id) ? { name: (pic.get(t.id) as any).picName, whatsapp: (pic.get(t.id) as any).picWhatsapp, email: (pic.get(t.id) as any).picEmail } : null,
    }));
  }

  async tenantDetail(id: string) {
    const t = await this.mustTenant(id);
    const [periods, counts, reg, sub, users] = await Promise.all([
      this.periodsOf([id]), this.counts(),
      this.sys.schoolRegistration.findFirst({ where: { tenantId: id } }),
      this.sys.subscription.findFirst({ where: { tenantId: id }, orderBy: { createdAt: 'desc' }, include: { plan: true } }),
      this.listUsers(id),
    ]);
    const list = periods.get(id) ?? [];
    return {
      id: t.id, name: t.name, slug: t.slug, npsn: t.npsn, address: t.address, phone: t.phone, timezone: t.timezone, isActive: t.isActive, createdAt: t.createdAt,
      wa: { status: t.waStatus, phoneNumberId: t.waPhoneNumberId, connectedAt: t.waConnectedAt, provider: env.wa.provider },
      ...this.serviceView(t.isActive, list), usage: counts.get(id) ?? { users: 0, teachers: 0, students: 0, classes: 0 },
      plan: sub ? { name: sub.plan.name, maxStudents: sub.plan.maxStudents, maxUsers: sub.plan.maxUsers } : null,
      periods: list.map((p) => ({ kind: p.kind, startsAt: p.startsAt, endsAt: p.endsAt, amountIdr: p.amountIdr, note: p.note, createdAt: p.createdAt })),
      registration: reg ? { id: reg.id, refCode: reg.refCode, picName: reg.picName, picPosition: reg.picPosition, picEmail: reg.picEmail, picWhatsapp: reg.picWhatsapp, schoolPhone: reg.schoolPhone, createdAt: reg.createdAt } : null,
      users,
    };
  }

  async createTenant(actor: AuthUser, d: TenantDto) {
    const plan = await this.sys.subscriptionPlan.findUnique({ where: { code: 'STANDARD' } });
    if (!plan) throw new BadRequestException('Paket STANDARD belum ada. Jalankan migrasi.');
    const temp = generateTempPassword();
    const hash = await bcrypt.hash(temp, 12);
    const email = d.adminEmail.trim().toLowerCase();
    try {
      const r = await this.sys.$transaction(async (tx) => {
        const tenant = await tx.tenant.create({ data: { name: d.name.trim(), slug: d.slug, npsn: d.npsn, address: d.address, phone: d.phone, timezone: 'Asia/Jakarta', isActive: false } });
        await tx.schoolSettings.create({ data: { tenantId: tenant.id } });
        await tx.subscription.create({ data: { tenantId: tenant.id, planId: plan.id, status: 'ACTIVE' } });
        const admin = await tx.user.create({ data: { tenantId: tenant.id, email, passwordHash: hash, fullName: d.adminName.trim(), role: 'ADMIN', mustChangePassword: true } });
        if (d.registrationId) await tx.schoolRegistration.update({ where: { id: d.registrationId }, data: { tenantId: tenant.id, updatedAt: new Date() } });
        return { tenant, admin };
      });
      await this.audit.logSystem({ tenantId: r.tenant.id, actorId: actor.id, action: 'CREATE_TENANT', entity: 'tenant', entityId: r.tenant.id, data: { slug: d.slug, registrationId: d.registrationId } });
      return { id: r.tenant.id, slug: r.tenant.slug, isActive: false, admin: { email: r.admin.email, temporaryPassword: temp } };
    } catch (e: any) {
      if (e?.code === 'P2002') throw new ConflictException(String(e?.meta?.target ?? '').includes('slug') ? 'Slug sudah dipakai sekolah lain' : 'Email admin sudah dipakai akun lain');
      throw e;
    }
  }

  async updateTenant(actor: AuthUser, id: string, d: TenantPatchDto) {
    await this.mustTenant(id);
    const { adminId, adminName, adminEmail, ...profile } = d;
    const account = { fullName: adminName, email: adminEmail?.toLowerCase() };
    const changeAdmin = adminName !== undefined || adminEmail !== undefined;
    try {
      await this.sys.$transaction(async (tx) => {
        const where = { id: adminId, tenantId: id, role: 'ADMIN' as const, deletedAt: null };
        const admin = await tx.user.findFirst({ where, select: { fullName: true, email: true } });
        if (!admin) throw new NotFoundException('Akun admin sekolah tidak ditemukan.');
        if ((adminName ?? admin.fullName).trim().length < 2 || !(adminEmail ?? admin.email).trim()) {
          throw new BadRequestException('Lengkapi nama dan email admin sekolah.');
        }
        if (changeAdmin) {
          await tx.user.update({ where, data: account });
          await this.audit.log(tx, { tenantId: id, actorId: actor.id, action: 'UPDATE_USER', entity: 'user', entityId: adminId, data: account });
        }
        await tx.tenant.update({ where: { id }, data: profile });
        await this.audit.log(tx, { tenantId: id, actorId: actor.id, action: 'UPDATE_TENANT', entity: 'tenant', entityId: id, data: profile });
      });
    } catch (e: any) {
      if (e?.code === 'P2002') throw new ConflictException('Email admin sudah dipakai akun lain.');
      throw e;
    }
    if (changeAdmin) this.guard.invalidate(adminId);
    return { id };
  }

  // ------------------------------------------------------------ aktivasi, perpanjangan, nonaktif
  /** Aktivasi pertama (atau aktivasi ulang setelah dinonaktifkan): mulai dihitung SEKARANG, 6 bulan kalender. */
  async activate(actor: AuthUser, id: string, d: { amountIdr?: number; note?: string }) {
    const t = await this.mustTenant(id);
    const periods = (await this.periodsOf([id])).get(id) ?? [];
    if (t.isActive && periods.length) throw new BadRequestException('Sekolah sudah aktif. Gunakan "Sudah aktivasi" untuk memperpanjang.');
    const now = new Date();
    const ends = addMonths(now, SEMESTER_MONTHS);
    await this.sys.$transaction(async (tx) => {
      await tx.tenant.update({ where: { id }, data: { isActive: true } });
      await tx.servicePeriod.create({ data: { tenantId: id, kind: periods.length ? 'AKTIVASI_ULANG' : 'AKTIVASI', startsAt: now, endsAt: ends, amountIdr: d.amountIdr ?? null, note: d.note || null, createdBy: actor.id } });
      await tx.subscription.updateMany({ where: { tenantId: id, status: { in: ['TRIAL', 'ACTIVE', 'PAST_DUE'] } }, data: { status: 'ACTIVE', currentPeriodEnd: ends } });
      await tx.schoolRegistration.updateMany({ where: { tenantId: id }, data: { status: 'AKTIF', updatedAt: now } });
    });
    await this.audit.logSystem({ tenantId: id, actorId: actor.id, action: 'ACTIVATE_TENANT', entity: 'tenant', entityId: id, data: { endsAt: ends, amountIdr: d.amountIdr } });
    const wa = await this.prepareWa(actor, id);
    return { id, isActive: true, serviceStart: now, serviceEnd: ends, wa };
  }

  /** "Sudah aktivasi": perpanjang 6 bulan. Dari akhir periode bila belum lewat, selain itu dari sekarang. */
  async renew(actor: AuthUser, id: string, d: { amountIdr?: number; note?: string }) {
    const t = await this.mustTenant(id);
    const periods = (await this.periodsOf([id])).get(id) ?? [];
    if (!periods.length) throw new BadRequestException('Sekolah belum pernah diaktifkan. Gunakan "Aktifkan".');
    if (!t.isActive) throw new BadRequestException('Sekolah sedang nonaktif. Gunakan "Aktifkan kembali".');
    const starts = renewalStart(periods[0].endsAt);
    const ends = addMonths(starts, SEMESTER_MONTHS);
    await this.sys.$transaction(async (tx) => {
      await tx.servicePeriod.create({ data: { tenantId: id, kind: 'PERPANJANGAN', startsAt: starts, endsAt: ends, amountIdr: d.amountIdr ?? null, note: d.note || null, createdBy: actor.id } });
      await tx.subscription.updateMany({ where: { tenantId: id, status: { in: ['TRIAL', 'ACTIVE', 'PAST_DUE'] } }, data: { status: 'ACTIVE', currentPeriodEnd: ends } });
    });
    await this.audit.logSystem({ tenantId: id, actorId: actor.id, action: 'RENEW_TENANT', entity: 'tenant', entityId: id, data: { startsAt: starts, endsAt: ends, amountIdr: d.amountIdr } });
    return { id, serviceStart: starts, serviceEnd: ends };
  }

  /** "Belum aktivasi": hanya pengelola yang bisa. Seluruh pengguna sekolah tidak bisa masuk. Data tidak dihapus. */
  async deactivate(actor: AuthUser, id: string, d: { note?: string }) {
    await this.mustTenant(id);
    await this.sys.tenant.update({ where: { id }, data: { isActive: false } });
    const users = await this.sys.user.findMany({ where: { tenantId: id }, select: { id: true } });
    users.forEach((u) => this.guard.invalidate(u.id));
    await this.audit.logSystem({ tenantId: id, actorId: actor.id, action: 'DEACTIVATE_TENANT', entity: 'tenant', entityId: id, data: { note: d.note } });
    return { id, isActive: false };
  }

  // ------------------------------------------------------------ WhatsApp per sekolah
  /**
   * Dipanggil saat aktivasi. Mode mock (pengembangan): tersambung otomatis. Mode meta (produksi): nomor sekolah harus
   * didaftarkan ke WhatsApp Business Platform dulu (verifikasi OTP ke nomor itu, hanya bisa oleh pemilik nomor/pengelola),
   * jadi status menjadi MENUNGGU sampai super admin memasukkan ID nomor dari Meta di halaman sekolah.
   */
  private async prepareWa(actor: AuthUser, id: string) {
    const t = await this.mustTenant(id);
    if (t.waStatus === 'CONNECTED') return { status: 'CONNECTED' };
    if (!t.phone || !normalizeIdPhone(t.phone)) return { status: 'NONE', reason: 'Nomor telepon sekolah belum diisi atau tidak valid' };
    if (env.wa.provider === 'mock') return this.connectWa(actor, id, {});
    await this.sys.tenant.update({ where: { id }, data: { waStatus: 'PENDING' } });
    return { status: 'PENDING' };
  }

  async connectWa(actor: AuthUser, id: string, d: { phoneNumberId?: string; phone?: string; testTo?: string }) {
    const t = await this.mustTenant(id);
    const phone = normalizeIdPhone(d.phone ?? t.phone ?? '');
    if (!phone) throw new BadRequestException('Nomor telepon sekolah belum diisi atau tidak valid');
    const phoneNumberId = env.wa.provider === 'mock' ? (d.phoneNumberId?.trim() || `mock-${t.slug}`) : d.phoneNumberId?.trim();
    if (!phoneNumberId || (env.wa.provider !== 'mock' && !/^\d{8,20}$/.test(phoneNumberId))) throw new BadRequestException('ID nomor telepon WhatsApp (Phone Number ID dari Meta) wajib diisi: 8-20 angka');
    if (d.testTo) {
      const to = normalizeIdPhone(d.testTo);
      if (!to) throw new BadRequestException('Nomor tujuan uji tidak valid');
      await this.delivery.sendTest(id, t.name, to, phoneNumberId).catch((e: any) => { throw new BadRequestException(`Uji kirim gagal: ${e?.message ?? e}`); });
    }
    try {
      await this.sys.$transaction(async (tx) => {
        await tx.tenant.update({ where: { id }, data: { phone, waPhoneNumberId: phoneNumberId, waStatus: 'CONNECTED', waConnectedAt: new Date() } });
        await tx.schoolSettings.upsert({ where: { tenantId: id }, create: { tenantId: id, notificationsEnabled: true }, update: { notificationsEnabled: true } });
      });
    } catch (e: any) {
      if (e?.code === 'P2002') throw new ConflictException('ID nomor ini sudah dipakai sekolah lain');
      throw e;
    }
    await this.audit.logSystem({ tenantId: id, actorId: actor.id, action: 'WA_TEST_OK', entity: 'whatsapp', entityId: id, data: { provider: env.wa.provider, tested: !!d.testTo } });
    await this.audit.logSystem({ tenantId: id, actorId: actor.id, action: 'WA_CONNECT', entity: 'tenant', entityId: id, data: { phoneNumberId } });
    return { status: 'CONNECTED', phoneNumberId };
  }

  async disconnectWa(actor: AuthUser, id: string) {
    await this.mustTenant(id);
    await this.sys.$transaction(async (tx) => {
      await tx.tenant.update({ where: { id }, data: { waPhoneNumberId: null, waStatus: 'NONE', waConnectedAt: null } });
      await tx.schoolSettings.updateMany({ where: { tenantId: id }, data: { notificationsEnabled: false } });
    });
    await this.audit.logSystem({ tenantId: id, actorId: actor.id, action: 'WA_DISCONNECT', entity: 'tenant', entityId: id });
    return { status: 'NONE' };
  }

  // ------------------------------------------------------------ data sekolah: siswa, kelas, orang tua (CRUD oleh super admin)
  students(actor: AuthUser, tenantId: string, q: { q?: string; classId?: string; status?: string; page?: number; pageSize?: number }) { return this.mustTenant(tenantId).then(() => this.people.students(this.asAdmin(actor, tenantId), q)); }
  classes(actor: AuthUser, tenantId: string) { return this.mustTenant(tenantId).then(() => this.academic.classes(this.asAdmin(actor, tenantId))); }
  createStudent(actor: AuthUser, tenantId: string, d: Parameters<PeopleService['createStudent']>[1]) { return this.mustTenant(tenantId).then(() => this.people.createStudent(this.asAdmin(actor, tenantId), d)); }
  updateStudent(actor: AuthUser, tenantId: string, id: string, d: Parameters<PeopleService['updateStudent']>[2]) { return this.mustTenant(tenantId).then(() => this.people.updateStudent(this.asAdmin(actor, tenantId), id, d)); }
  deleteStudent(actor: AuthUser, tenantId: string, id: string) { return this.mustTenant(tenantId).then(() => this.people.archiveStudent(this.asAdmin(actor, tenantId), id)); }
  moveStudent(actor: AuthUser, tenantId: string, id: string, classId: string) { return this.mustTenant(tenantId).then(() => this.people.moveStudent(this.asAdmin(actor, tenantId), id, classId)); }
  addContact(actor: AuthUser, tenantId: string, studentId: string, d: Parameters<PeopleService['addContact']>[2]) { return this.mustTenant(tenantId).then(() => this.people.addContact(this.asAdmin(actor, tenantId), studentId, d)); }
  updateContact(actor: AuthUser, tenantId: string, id: string, d: Parameters<PeopleService['updateContact']>[2]) { return this.mustTenant(tenantId).then(() => this.people.updateContact(this.asAdmin(actor, tenantId), id, d)); }
  verifyContact(actor: AuthUser, tenantId: string, id: string, d: { verified: boolean; waConsent: boolean }) { return this.mustTenant(tenantId).then(() => this.people.verifyContact(this.asAdmin(actor, tenantId), id, d)); }
  removeContact(actor: AuthUser, tenantId: string, id: string) { return this.mustTenant(tenantId).then(() => this.people.removeContact(this.asAdmin(actor, tenantId), id)); }

  // ------------------------------------------------------------ akun pengguna sekolah
  listUsers(tenantId: string) {
    return this.sys.user.findMany({
      where: { tenantId, deletedAt: null }, orderBy: [{ role: 'asc' }, { fullName: 'asc' }],
      select: { id: true, email: true, fullName: true, role: true, isActive: true, mustChangePassword: true, lastLoginAt: true, createdAt: true, teacher: { select: { nip: true } } },
    });
  }

  async createUser(actor: AuthUser, tenantId: string, d: { fullName: string; email: string; role: 'ADMIN' | 'KEPSEK' | 'GURU'; password?: string; nip?: string }) {
    await this.mustTenant(tenantId);
    if (d.password) { const p = passwordProblem(d.password); if (p) throw new BadRequestException(p); }
    const pw = d.password ?? generateTempPassword();
    const hash = await bcrypt.hash(pw, 12);
    try {
      const u = await this.sys.$transaction(async (tx) => {
        const user = await tx.user.create({ data: { tenantId, email: d.email.trim().toLowerCase(), passwordHash: hash, fullName: d.fullName.trim(), role: d.role, mustChangePassword: !d.password } });
        if (d.role === 'GURU') await tx.teacherProfile.create({ data: { tenantId, userId: user.id, nip: d.nip || null } });
        return user;
      });
      await this.audit.logSystem({ tenantId, actorId: actor.id, action: 'CREATE_USER', entity: 'user', entityId: u.id, data: { role: d.role, email: u.email } });
      return { id: u.id, email: u.email, password: pw };
    } catch (e: any) {
      if (e?.code === 'P2002') throw new ConflictException('Email atau NIP sudah dipakai');
      throw e;
    }
  }

  private async schoolUser(id: string) {
    const u = await this.sys.user.findUnique({ where: { id }, include: { teacher: true } });
    if (!u || u.deletedAt || !u.tenantId || u.role === 'PLATFORM_ADMIN') throw new NotFoundException('Pengguna tidak ditemukan');
    return u;
  }

  async updateUser(actor: AuthUser, id: string, d: { fullName?: string; email?: string; isActive?: boolean; nip?: string }) {
    const u = await this.schoolUser(id);
    try {
      await this.sys.$transaction(async (tx) => {
        await tx.user.update({ where: { id }, data: { ...(d.fullName ? { fullName: d.fullName.trim() } : {}), ...(d.email ? { email: d.email.trim().toLowerCase() } : {}), ...(d.isActive !== undefined ? { isActive: d.isActive } : {}) } });
        if (d.nip !== undefined && u.teacher) await tx.teacherProfile.update({ where: { id: u.teacher.id }, data: { nip: d.nip || null } });
      });
    } catch (e: any) {
      if (e?.code === 'P2002') throw new ConflictException('Email atau NIP sudah dipakai');
      throw e;
    }
    this.guard.invalidate(id);
    await this.audit.logSystem({ tenantId: u.tenantId, actorId: actor.id, action: 'UPDATE_USER', entity: 'user', entityId: id, data: d });
    return { id };
  }

  /** Mengatur kata sandi baru. Kata sandi lama tidak bisa dilihat (disimpan sebagai hash); yang bisa dilakukan hanya menggantinya. */
  async setPassword(actor: AuthUser, id: string, d: { password?: string }) {
    const u = await this.schoolUser(id);
    if (d.password) { const p = passwordProblem(d.password); if (p) throw new BadRequestException(p); }
    const pw = d.password ?? generateTempPassword();
    await this.sys.user.update({ where: { id }, data: { passwordHash: await bcrypt.hash(pw, 12), mustChangePassword: !d.password } });
    this.guard.invalidate(id);
    await this.audit.logSystem({ tenantId: u.tenantId, actorId: actor.id, action: 'RESET_PASSWORD', entity: 'user', entityId: id, data: { generated: !d.password } });
    return { email: u.email, password: pw, mustChangePassword: !d.password };
  }

  /** Hapus lunak: akun tidak bisa masuk, riwayat absensi/nilai tetap utuh, email dibebaskan untuk dipakai ulang. */
  async deleteUser(actor: AuthUser, id: string) {
    const u = await this.schoolUser(id);
    await this.sys.user.update({ where: { id }, data: { deletedAt: new Date(), isActive: false, email: `hapus-${id.slice(0, 8)}.${u.email}` } });
    this.guard.invalidate(id);
    await this.audit.logSystem({ tenantId: u.tenantId, actorId: actor.id, action: 'DELETE_USER', entity: 'user', entityId: id, data: { role: u.role } });
    return { id };
  }

  // ------------------------------------------------------------ laporan lengkap per sekolah (Excel)
  async schoolReport(actor: AuthUser, id: string): Promise<{ buf: Buffer; filename: string }> {
    const t = await this.mustTenant(id);
    const MAX_ROWS = 150_000;
    const [detail, classes, enrolls, students, contacts, teachers, subjects, schedules, homerooms, daily, tAtt, cats, grades, notif, years] = await Promise.all([
      this.tenantDetail(id),
      this.sys.schoolClass.findMany({ where: { tenantId: id }, orderBy: [{ gradeLevel: 'asc' }, { name: 'asc' }] }),
      this.sys.enrollment.findMany({ where: { tenantId: id, endedAt: null } }),
      this.sys.studentProfile.findMany({ where: { tenantId: id, deletedAt: null }, orderBy: { fullName: 'asc' } }),
      this.sys.parentContact.findMany({ where: { tenantId: id, isPrimary: true } }),
      this.sys.teacherProfile.findMany({ where: { tenantId: id }, include: { user: { select: { fullName: true, email: true, isActive: true, deletedAt: true } } } }),
      this.sys.subject.findMany({ where: { tenantId: id }, orderBy: { name: 'asc' } }),
      this.sys.teachingSchedule.findMany({ where: { tenantId: id }, orderBy: [{ dayOfWeek: 'asc' }, { startMin: 'asc' }] }),
      this.sys.homeroomAssignment.findMany({ where: { tenantId: id, validTo: null } }),
      this.sys.dailyAttendance.findMany({ where: { tenantId: id }, orderBy: [{ date: 'asc' }], take: MAX_ROWS }),
      this.sys.teacherAttendance.findMany({ where: { tenantId: id } }),
      this.sys.gradeCategory.findMany({ where: { tenantId: id }, include: { assignment: true } }),
      this.sys.gradeRecord.findMany({ where: { tenantId: id }, take: MAX_ROWS }),
      this.sys.notificationQueue.groupBy({ by: ['type', 'status'], where: { tenantId: id }, _count: { _all: true } }),
      this.sys.academicYear.findMany({ where: { tenantId: id }, include: { semesters: true } }),
    ]);

    const className = new Map(classes.map((c) => [c.id, c.name]));
    const studentOf = new Map(students.map((s) => [s.id, s]));
    const classOfStudent = new Map(enrolls.map((e) => [e.studentId, e.classId]));
    const subjectName = new Map(subjects.map((s) => [s.id, s.name]));
    const teacherName = new Map(teachers.map((x: any) => [x.id, x.user.fullName]));
    const phoneOf = new Map(contacts.map((c) => [c.studentId, c]));
    const DAYS = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
    const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

    const wb = new ExcelJS.Workbook();
    wb.creator = 'SABWA';
    wb.created = new Date();
    const sheet = (name: string, cols: [string, number][], rows: unknown[][]) => {
      const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
      ws.columns = cols.map(([header, width]) => ({ header, width }));
      const head = ws.getRow(1);
      head.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      head.eachCell((c) => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0A4F55' } }; });
      rows.forEach((r) => ws.addRow(r.map((v) => (typeof v === 'string' ? safeCell(v) : v))));
      if (cols.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
      return ws;
    };

    // 1. Ringkasan
    const sum = wb.addWorksheet('Ringkasan');
    sum.columns = [{ width: 30 }, { width: 60 }];
    const kv: [string, unknown][] = [
      ['Nama sekolah', t.name], ['Slug', t.slug], ['NPSN', t.npsn ?? ''], ['Alamat', t.address ?? ''], ['Telepon', t.phone ?? ''], ['Zona waktu', t.timezone],
      ['Status akun', t.isActive ? 'Aktif' : 'Nonaktif'], ['Status layanan', detail.state], ['Layanan mulai', dts(detail.serviceStart)], ['Layanan berakhir', dts(detail.serviceEnd)],
      ['Sisa hari', detail.daysLeft ?? ''], ['Jumlah perpanjangan', detail.renewals], ['Paket', detail.plan?.name ?? ''],
      ['Jumlah pengguna', detail.usage.users], ['Jumlah guru', detail.usage.teachers], ['Jumlah siswa aktif', detail.usage.students], ['Jumlah kelas', detail.usage.classes],
      ['PIC (dari pendaftaran)', detail.registration?.picName ?? ''], ['WhatsApp PIC', detail.registration?.picWhatsapp ?? ''], ['Email PIC', detail.registration?.picEmail ?? ''],
      ['Laporan dibuat', dts(new Date()) + ' UTC'], ['Catatan', 'Kata sandi tidak dicantumkan (disimpan sebagai hash). Absensi/nilai dibatasi ' + MAX_ROWS + ' baris per lembar.'],
    ];
    kv.forEach(([k, v]) => { const r = sum.addRow([k, typeof v === 'string' ? safeCell(v) : v]); r.getCell(1).font = { bold: true }; });
    sum.addRow([]);
    sum.addRow(['Riwayat masa layanan']).font = { bold: true };
    detail.periods.forEach((p) => sum.addRow([`${p.kind} · ${dts(p.startsAt)} s.d. ${dts(p.endsAt)}`, `Nominal: ${p.amountIdr ?? '-'} ${p.note ? '· ' + safeCell(p.note) : ''}`]));
    sum.addRow([]);
    sum.addRow(['Tahun ajaran & semester']).font = { bold: true };
    years.forEach((y) => sum.addRow([`${y.name}${y.isActive ? ' (aktif)' : ''}`, y.semesters.map((s) => `${s.name}${s.isActive ? '*' : ''} ${dstr(s.startDate)}–${dstr(s.endDate)}`).join(' | ')]));
    sum.addRow([]);
    sum.addRow(['Notifikasi WhatsApp (jumlah per jenis dan status)']).font = { bold: true };
    notif.forEach((n: any) => sum.addRow([`${n.type} · ${n.status}`, n._count._all]));

    // 2. Akun
    sheet('Akun', [['Nama', 28], ['Email', 34], ['Peran', 12], ['Status', 10], ['Masuk terakhir (UTC)', 20], ['Dibuat (UTC)', 20], ['Wajib ganti sandi', 16]],
      detail.users.map((u: any) => [u.fullName, u.email, u.role, u.isActive ? 'Aktif' : 'Nonaktif', dts(u.lastLoginAt), dts(u.createdAt), u.mustChangePassword ? 'Ya' : 'Tidak']));

    // 3. Kelas
    const hmByClass = new Map(homerooms.map((h) => [h.classId, h.teacherId]));
    const perClass = new Map<string, number>();
    enrolls.forEach((e) => perClass.set(e.classId, (perClass.get(e.classId) ?? 0) + 1));
    sheet('Kelas', [['Kelas', 14], ['Tingkat', 9], ['Jumlah siswa', 13], ['Wali kelas', 28]],
      classes.map((c) => [c.name, c.gradeLevel, perClass.get(c.id) ?? 0, teacherName.get(hmByClass.get(c.id) ?? '') ?? '']));

    // 4. Siswa
    sheet('Siswa', [['NIS', 12], ['NISN', 12], ['Nama', 28], ['JK', 5], ['Status', 10], ['Kelas', 12], ['Tahun masuk', 12], ['Orang tua', 24], ['No. WhatsApp orang tua', 20], ['Terverifikasi', 12]],
      students.map((s) => { const p = phoneOf.get(s.id); return [s.nis ?? '', s.nisn ?? '', s.fullName, s.gender ?? '', s.status, className.get(classOfStudent.get(s.id) ?? '') ?? '', s.entryYear ?? '', p?.name ?? '', p?.phoneE164 ?? '', p?.isVerified ? 'Ya' : 'Belum']; }));

    // 5. Guru
    const hmTeacher = new Map(homerooms.map((h) => [h.teacherId, className.get(h.classId) ?? '']));
    sheet('Guru', [['Nama', 28], ['Email', 34], ['NIP', 20], ['Status', 10], ['Wali kelas', 14]],
      teachers.filter((x: any) => !x.user.deletedAt).map((x: any) => [x.user.fullName, x.user.email, x.nip ?? '', x.user.isActive ? 'Aktif' : 'Nonaktif', hmTeacher.get(x.id) ?? '']));

    // 6. Jadwal
    sheet('Jadwal', [['Hari', 10], ['Mulai', 8], ['Selesai', 8], ['Kelas', 12], ['Mata pelajaran', 24], ['Guru', 28], ['Ruang', 12]],
      schedules.map((s) => [DAYS[s.dayOfWeek] ?? s.dayOfWeek, hm(s.startMin), hm(s.endMin), className.get(s.classId) ?? '', subjectName.get(s.subjectId) ?? '', teacherName.get(s.teacherId) ?? '', s.room ?? '']));

    // 7. Rekap absensi siswa
    const rec = new Map<string, Record<string, number>>();
    for (const a of daily) { const r = rec.get(a.studentId) ?? {}; r[a.status] = (r[a.status] ?? 0) + 1; rec.set(a.studentId, r); }
    sheet('Rekap absensi siswa', [['NIS', 12], ['Nama', 28], ['Kelas', 12], ['Hadir', 8], ['Terlambat', 10], ['Sakit', 8], ['Izin', 8], ['Alpa', 8], ['Dinas', 8], ['Total', 8], ['% Hadir', 10]],
      students.map((s) => { const r = rec.get(s.id) ?? {}; const tot = Object.values(r).reduce((x, y) => x + y, 0); const pres = (r.HADIR ?? 0) + (r.TERLAMBAT ?? 0);
        return [s.nis ?? '', s.fullName, className.get(classOfStudent.get(s.id) ?? '') ?? '', r.HADIR ?? 0, r.TERLAMBAT ?? 0, r.SAKIT ?? 0, r.IZIN ?? 0, r.ALPA ?? 0, r.DINAS ?? 0, tot, tot ? Math.round((pres / tot) * 1000) / 10 : '']; }));

    // 8. Absensi harian (mentah)
    sheet('Absensi harian', [['Tanggal', 12], ['Kelas', 12], ['NIS', 12], ['Nama', 28], ['Status', 11], ['Catatan', 30]],
      daily.map((a) => [dstr(a.date), className.get(a.classId) ?? '', studentOf.get(a.studentId)?.nis ?? '', studentOf.get(a.studentId)?.fullName ?? '', a.status, a.note ?? '']));

    // 9. Absensi guru
    const tr = new Map<string, Record<string, number>>();
    for (const a of tAtt) { const r = tr.get(a.teacherId) ?? {}; r[a.status] = (r[a.status] ?? 0) + 1; tr.set(a.teacherId, r); }
    sheet('Absensi guru', [['Guru', 28], ['Hadir', 8], ['Sakit', 8], ['Izin', 8], ['Alpa', 8], ['Dinas', 8], ['Tercatat', 10]],
      teachers.filter((x: any) => !x.user.deletedAt).map((x: any) => { const r = tr.get(x.id) ?? {}; return [x.user.fullName, r.HADIR ?? 0, r.SAKIT ?? 0, r.IZIN ?? 0, r.ALPA ?? 0, r.DINAS ?? 0, Object.values(r).reduce((a2, b2) => a2 + b2, 0)]; }));

    // 10. Nilai
    const catOf = new Map(cats.map((c: any) => [c.id, c]));
    sheet('Nilai', [['Kelas', 12], ['Mata pelajaran', 24], ['Komponen', 14], ['Bobot (%)', 10], ['NIS', 12], ['Nama', 28], ['Nilai', 8]],
      grades.map((g: any) => { const c: any = catOf.get(g.categoryId); const s = studentOf.get(g.studentId); return [className.get(c?.assignment.classId) ?? '', subjectName.get(c?.assignment.subjectId) ?? '', c?.name ?? '', Number(c?.weight ?? 0), s?.nis ?? '', s?.fullName ?? '', Number(g.score)]; }));

    const buf = Buffer.from(await wb.xlsx.writeBuffer());
    await this.audit.logSystem({ tenantId: id, actorId: actor.id, action: 'DOWNLOAD_SCHOOL_REPORT', entity: 'tenant', entityId: id });
    return { buf, filename: `laporan-${t.slug}-${new Date().toISOString().slice(0, 10)}.xlsx` };
  }

  // ------------------------------------------------------------ paket (batas siswa/pengguna)
  plans() { return this.sys.subscriptionPlan.findMany({ orderBy: { priceIdr: 'asc' } }); }

  async createPlan(actor: AuthUser, d: { code: string; name: string; priceIdr: number; maxStudents: number; maxUsers: number; waQuotaMonthly: number }) {
    const p = await this.sys.subscriptionPlan.create({ data: { ...d, code: d.code.toUpperCase() } }).catch((e) => { if (e?.code === 'P2002') throw new ConflictException('Kode paket sudah ada'); throw e; });
    await this.audit.logSystem({ actorId: actor.id, action: 'CREATE_PLAN', entity: 'plan', entityId: p.id, data: d });
    return p;
  }

  async updatePlan(actor: AuthUser, id: string, d: Partial<{ name: string; priceIdr: number; maxStudents: number; maxUsers: number; waQuotaMonthly: number; isActive: boolean }>) {
    const p = await this.sys.subscriptionPlan.update({ where: { id }, data: d });
    await this.audit.logSystem({ actorId: actor.id, action: 'UPDATE_PLAN', entity: 'plan', entityId: id, data: d });
    return p;
  }

  logs(tenantId?: string) {
    return this.sys.auditLog.findMany({
      where: tenantId ? { tenantId, entity: { in: ['tenant', 'user', 'plan', 'school_registration'] } } : { OR: [{ tenantId: null }, { entity: { in: ['tenant', 'user', 'plan', 'school_registration'] } }] },
      orderBy: { createdAt: 'desc' }, take: 200,
    });
  }

  // ------------------------------------------------------------ pendaftaran PIC dari situs publik
  async registrations(status?: string) {
    const rows = await this.sys.schoolRegistration.findMany({ where: status ? { status } : undefined, orderBy: { createdAt: 'desc' }, take: 300 });
    return rows.map((r) => ({ ...r, ip: undefined, userAgent: undefined }));
  }

  async updateRegistration(actor: AuthUser, id: string, d: { status?: string; handledNote?: string }) {
    const r = await this.sys.schoolRegistration.findUnique({ where: { id }, select: { id: true } });
    if (!r) throw new NotFoundException('Pendaftaran tidak ditemukan');
    const updated = await this.sys.schoolRegistration.update({
      where: { id }, data: { ...(d.status ? { status: d.status } : {}), ...(d.handledNote !== undefined ? { handledNote: d.handledNote || null } : {}), updatedAt: new Date() },
    });
    await this.audit.logSystem({ actorId: actor.id, action: 'UPDATE_REGISTRATION', entity: 'school_registration', entityId: id, data: { status: d.status } });
    return { ...updated, ip: undefined, userAgent: undefined };
  }
}
