import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { AuditService } from '../common/audit.service';
import { generateTempPassword } from '../common/lib/password';
import type { AuthUser } from '../common/types';
import { SystemPrismaService } from '../prisma/prisma.service';

/**
 * Modul pengelola SaaS. Memakai klien sistem (BYPASS RLS) HANYA pada tabel platform:
 * tenants, paket, langganan, pembayaran, dan agregat jumlah. Tidak ada query ke data akademik/siswa/nilai/nomor orang tua.
 */
@Injectable()
export class PlatformService {
  constructor(private sys: SystemPrismaService, private audit: AuditService) {}

  async overview() {
    const [tenants, active, subs, plans, pending, failed24h, sentMonth] = await Promise.all([
      this.sys.tenant.count(),
      this.sys.tenant.count({ where: { isActive: true } }),
      this.sys.subscription.groupBy({ by: ['status'], _count: { _all: true } }),
      this.sys.subscription.groupBy({ by: ['planId'], _count: { _all: true }, where: { status: { in: ['TRIAL', 'ACTIVE', 'PAST_DUE'] } } }),
      this.sys.notificationQueue.count({ where: { status: { in: ['PENDING', 'PROCESSING'] } } }),
      this.sys.notificationQueue.count({ where: { status: 'FAILED', updatedAt: { gte: new Date(Date.now() - 86400000) } } }),
      this.sys.notificationQueue.count({ where: { status: { in: ['SENT', 'DELIVERED'] }, sentAt: { gte: new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)) } } }),
    ]);
    const planRows = await this.sys.subscriptionPlan.findMany();
    const soon = await this.sys.subscription.findMany({
      where: { OR: [{ status: 'TRIAL', trialEndsAt: { lte: new Date(Date.now() + 7 * 86400000) } }, { status: 'ACTIVE', currentPeriodEnd: { lte: new Date(Date.now() + 7 * 86400000) } }] },
      include: { tenant: { select: { id: true, name: true } } },
    });
    return {
      tenants: { total: tenants, active, inactive: tenants - active },
      subscriptions: Object.fromEntries(subs.map((s) => [s.status, s._count._all])),
      plans: plans.map((p) => ({ plan: planRows.find((x) => x.id === p.planId)?.name ?? '-', count: p._count._all })),
      system: { database: 'up', queuePending: pending, failedLast24h: failed24h, whatsappSentThisMonth: sentMonth },
      expiringSoon: soon.map((s) => ({ tenantId: s.tenant.id, tenant: s.tenant.name, status: s.status, endsAt: s.trialEndsAt ?? s.currentPeriodEnd })),
    };
  }

  async tenants(q?: string) {
    const rows = await this.sys.tenant.findMany({
      where: q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { slug: { contains: q, mode: 'insensitive' } }] } : {},
      include: { subscriptions: { orderBy: { createdAt: 'desc' }, take: 1, include: { plan: true } } }, orderBy: { createdAt: 'desc' }, take: 500,
    });
    const counts = await this.sys.$queryRaw<{ tenant_id: string; students: bigint; users: bigint }[]>`
      SELECT t.id AS tenant_id,
        (SELECT count(*) FROM student_profiles s WHERE s.tenant_id = t.id AND s.deleted_at IS NULL AND s.status = 'AKTIF') AS students,
        (SELECT count(*) FROM users u WHERE u.tenant_id = t.id AND u.deleted_at IS NULL AND u.is_active) AS users
      FROM tenants t`; // hanya agregat jumlah
    const c = new Map(counts.map((r) => [r.tenant_id, r]));
    return rows.map((t) => {
      const s = t.subscriptions[0];
      return { id: t.id, name: t.name, slug: t.slug, isActive: t.isActive, createdAt: t.createdAt,
        subscription: s ? { id: s.id, plan: s.plan.name, planCode: s.plan.code, status: s.status, trialEndsAt: s.trialEndsAt, currentPeriodEnd: s.currentPeriodEnd } : null,
        usage: { students: Number(c.get(t.id)?.students ?? 0), users: Number(c.get(t.id)?.users ?? 0) } };
    });
  }

  async createTenant(actor: AuthUser, d: { name: string; slug: string; adminName: string; adminEmail: string; planCode?: string; trialDays?: number; timezone?: string }) {
    const plan = await this.sys.subscriptionPlan.findUnique({ where: { code: d.planCode ?? 'TRIAL' } });
    if (!plan || !plan.isActive) throw new BadRequestException('Paket tidak ditemukan atau tidak aktif');
    const temp = generateTempPassword();
    const hash = await bcrypt.hash(temp, 12);
    const trialDays = d.trialDays ?? 30;
    const result = await this.sys.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({ data: { name: d.name.trim(), slug: d.slug, timezone: d.timezone ?? 'Asia/Jakarta' } });
      await tx.schoolSettings.create({ data: { tenantId: tenant.id } }); // notifikasi nonaktif sampai onboarding selesai
      const sub = await tx.subscription.create({ data: { tenantId: tenant.id, planId: plan.id, status: 'TRIAL', trialEndsAt: new Date(Date.now() + trialDays * 86400000) } });
      const admin = await tx.user.create({ data: { tenantId: tenant.id, email: d.adminEmail.trim().toLowerCase(), passwordHash: hash, fullName: d.adminName.trim(), role: 'ADMIN', mustChangePassword: true } });
      await tx.subscriptionEvent.create({ data: { tenantId: tenant.id, toPlan: plan.code, toStatus: 'TRIAL', actorId: actor.id } });
      return { tenant, sub, admin };
    });
    await this.audit.logSystem({ tenantId: result.tenant.id, actorId: actor.id, action: 'CREATE_TENANT', entity: 'tenant', entityId: result.tenant.id, data: { slug: d.slug, plan: plan.code } });
    return { id: result.tenant.id, slug: result.tenant.slug, admin: { email: result.admin.email, temporaryPassword: temp }, trialEndsAt: result.sub.trialEndsAt };
  }

  async setTenantActive(actor: AuthUser, id: string, isActive: boolean) {
    const t = await this.sys.tenant.update({ where: { id }, data: { isActive } }).catch(() => { throw new NotFoundException('Sekolah tidak ditemukan'); });
    await this.audit.logSystem({ tenantId: id, actorId: actor.id, action: isActive ? 'ACTIVATE_TENANT' : 'DEACTIVATE_TENANT', entity: 'tenant', entityId: id });
    return { id: t.id, isActive: t.isActive };
  }

  async changeSubscription(actor: AuthUser, tenantId: string, d: { planCode?: string; status?: 'TRIAL' | 'ACTIVE' | 'PAST_DUE' | 'SUSPENDED' | 'CANCELLED' | 'EXPIRED'; periodDays?: number }) {
    const cur = await this.sys.subscription.findFirst({ where: { tenantId }, orderBy: { createdAt: 'desc' }, include: { plan: true } });
    if (!cur) throw new NotFoundException('Langganan tidak ditemukan');
    const plan = d.planCode ? await this.sys.subscriptionPlan.findUnique({ where: { code: d.planCode } }) : null;
    if (d.planCode && !plan) throw new BadRequestException('Paket tidak ditemukan');
    const data: any = {};
    if (plan) data.planId = plan.id;
    if (d.status) data.status = d.status;
    if (d.periodDays) data.currentPeriodEnd = new Date(Date.now() + d.periodDays * 86400000);
    await this.sys.subscription.update({ where: { id: cur.id }, data });
    await this.sys.subscriptionEvent.create({ data: { tenantId, fromPlan: cur.plan.code, toPlan: plan?.code ?? cur.plan.code, fromStatus: cur.status, toStatus: d.status ?? cur.status, actorId: actor.id } });
    await this.audit.logSystem({ tenantId, actorId: actor.id, action: 'CHANGE_SUBSCRIPTION', entity: 'subscription', entityId: cur.id, data: d });
    return { ok: true };
  }

  subscriptionEvents(tenantId: string) {
    return this.sys.subscriptionEvent.findMany({ where: { tenantId }, orderBy: { createdAt: 'desc' }, take: 100 });
  }

  // ---- Paket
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

  // ---- Pembayaran (mode manual: belum ada gateway)
  payments(tenantId: string) { return this.sys.payment.findMany({ where: { tenantId }, orderBy: { createdAt: 'desc' }, take: 100 }); }

  async createPayment(actor: AuthUser, tenantId: string, d: { amountIdr: number; providerRef?: string }) {
    const sub = await this.sys.subscription.findFirst({ where: { tenantId }, orderBy: { createdAt: 'desc' } });
    const p = await this.sys.payment.create({ data: { tenantId, subscriptionId: sub?.id, amountIdr: d.amountIdr, provider: 'manual', providerRef: d.providerRef } });
    await this.audit.logSystem({ tenantId, actorId: actor.id, action: 'CREATE_PAYMENT', entity: 'payment', entityId: p.id, data: { amountIdr: d.amountIdr } });
    return p;
  }

  /**
   * Konfirmasi MANUAL oleh pengelola setelah memeriksa mutasi/bukti transfer. Ini bukan verifikasi gateway:
   * integrasi pembayaran otomatis (webhook server-to-server) belum diimplementasikan.
   */
  async markPaid(actor: AuthUser, paymentId: string, periodDays = 30) {
    const p = await this.sys.payment.findUnique({ where: { id: paymentId } });
    if (!p) throw new NotFoundException('Pembayaran tidak ditemukan');
    if (p.status === 'PAID') throw new BadRequestException('Pembayaran sudah dikonfirmasi');
    await this.sys.$transaction(async (tx) => {
      await tx.payment.update({ where: { id: p.id }, data: { status: 'PAID' } });
      if (p.subscriptionId) await tx.subscription.update({ where: { id: p.subscriptionId }, data: { status: 'ACTIVE', currentPeriodEnd: new Date(Date.now() + periodDays * 86400000) } });
    });
    await this.audit.logSystem({ tenantId: p.tenantId, actorId: actor.id, action: 'MARK_PAID_MANUAL', entity: 'payment', entityId: p.id, data: { periodDays } });
    return { ok: true };
  }

  logs() {
    return this.sys.auditLog.findMany({ where: { OR: [{ tenantId: null }, { entity: { in: ['tenant', 'subscription', 'plan', 'payment'] } }] }, orderBy: { createdAt: 'desc' }, take: 100 });
  }

  // ---- Pendaftaran PIC dari situs publik ----
  async registrations(status?: string) {
    const rows = await this.sys.schoolRegistration.findMany({
      where: status ? { status } : undefined, orderBy: { createdAt: 'desc' }, take: 300,
    });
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
