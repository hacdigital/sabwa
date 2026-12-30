import { Prisma, type NotificationQueue } from '@prisma/client';
import { tableOrder, tablePage, type PageOptions } from '../common/lib/table-page';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../common/audit.service';
import { DEFAULT_TEMPLATES, TEMPLATE_VARIABLES } from '../common/lib/message';
import { maskPhone, normalizeIdPhone } from '../common/lib/phone';
import { fromDbDate, toDbDate } from '../common/lib/time';
import type { TenantUser } from '../common/types';
import { PrismaService } from '../prisma/prisma.service';
import { DeliveryService } from './delivery.service';
import { QueueSyncService } from './queue.service';

const TYPES = ['DAILY_ABSENCE', 'LESSON_ABSENCE', 'DIGEST_ABSENCE'] as const;

@Injectable()
export class NotificationsService {
  constructor(private prisma: PrismaService, private audit: AuditService, private delivery: DeliveryService, private qs: QueueSyncService) {}

  async list(u: TenantUser, f: { status?: string; from?: string; to?: string; studentId?: string; followup?: boolean } & PageOptions) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const source = Prisma.sql`
        FROM notification_queue n LEFT JOIN student_profiles s ON s.id = n.student_id
        WHERE true
          ${f.status ? Prisma.sql`AND n.status = ${f.status}::notification_status` : Prisma.empty}
          ${f.studentId ? Prisma.sql`AND n.student_id = ${f.studentId}::uuid` : Prisma.empty}
          ${f.followup ? Prisma.sql`AND n.followup_needed` : Prisma.empty}
          ${f.from ? Prisma.sql`AND n.for_date >= ${toDbDate(f.from)}::date` : Prisma.empty}
          ${f.to ? Prisma.sql`AND n.for_date <= ${toDbDate(f.to)}::date` : Prisma.empty}`;
      // Sortir jenis dan status menurut label bahasa Indonesia yang dibaca pengguna.
      const order = tableOrder(f, {
        student: Prisma.sql`lower(s.full_name)`,
        type: Prisma.sql`CASE n.type WHEN 'DAILY_ABSENCE' THEN 'Absensi harian'
          WHEN 'LESSON_ABSENCE' THEN 'Absensi mapel' WHEN 'DIGEST_ABSENCE' THEN 'Ringkasan harian' END`,
        forDate: Prisma.sql`n.for_date`,
        status: Prisma.sql`CASE n.status WHEN 'PENDING' THEN 'Menunggu' WHEN 'PROCESSING' THEN 'Diproses'
          WHEN 'SENT' THEN 'Terkirim' WHEN 'DELIVERED' THEN 'Diterima' WHEN 'FAILED' THEN 'Gagal' WHEN 'CANCELLED' THEN 'Dibatalkan' END`,
        sentAt: Prisma.sql`n.sent_at`,
      }, Prisma.sql`n.created_at DESC, n.id`);
      type NotificationRow = Pick<NotificationQueue, 'id' | 'type' | 'status' | 'studentId' | 'forDate' | 'scheduledAt'
        | 'sentAt' | 'deliveredAt' | 'attempts' | 'lastError' | 'toPhone' | 'followupNeeded'> & { studentName: string | null };
      const { rows, ...pagination } = await tablePage<NotificationRow>(tx, f, {
        select: Prisma.sql`n.id, n.type, n.status, n.student_id AS "studentId", s.full_name AS "studentName",
          n.for_date AS "forDate", n.scheduled_at AS "scheduledAt", n.sent_at AS "sentAt", n.delivered_at AS "deliveredAt",
          n.attempts, n.last_error AS "lastError", n.to_phone AS "toPhone", n.followup_needed AS "followupNeeded"`,
        source, order,
      });
      return {
        ...pagination,
        items: rows.map((r) => ({
          id: r.id, type: r.type, status: r.status, student: { id: r.studentId, name: r.studentName ?? '-' }, forDate: fromDbDate(r.forDate),
          scheduledAt: r.scheduledAt, sentAt: r.sentAt, deliveredAt: r.deliveredAt, attempts: r.attempts, lastError: r.lastError,
          phone: maskPhone(r.toPhone), followupNeeded: r.followupNeeded,
        })),
      };
    });
  }

  async summary(u: TenantUser, from?: string, to?: string) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const rows = await tx.notificationQueue.groupBy({
        by: ['status'], _count: { _all: true },
        where: from || to ? { forDate: { ...(from ? { gte: toDbDate(from) } : {}), ...(to ? { lte: toDbDate(to) } : {}) } } : {},
      });
      const byStatus: Record<string, number> = {};
      rows.forEach((r) => { byStatus[r.status] = r._count._all; });
      const followups = await tx.notificationQueue.count({ where: { followupNeeded: true } });
      return { byStatus, followups };
    });
  }

  async retry(u: TenantUser, id: string) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const row = await tx.notificationQueue.findUnique({ where: { id } });
      if (!row) throw new NotFoundException('Notifikasi tidak ditemukan');
      if (row.status !== 'FAILED') throw new BadRequestException('Hanya notifikasi berstatus GAGAL yang dapat dicoba ulang');
      await tx.notificationQueue.update({ where: { id }, data: { status: 'PENDING', attempts: 0, scheduledAt: new Date(), lastError: null, lockedAt: null } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'RETRY', entity: 'notification', entityId: id });
      return { ok: true };
    });
  }

  async cancel(u: TenantUser, id: string) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const r = await tx.notificationQueue.updateMany({ where: { id, status: { in: ['PENDING', 'FAILED'] } }, data: { status: 'CANCELLED', lastError: 'Dibatalkan oleh admin' } });
      if (r.count === 0) throw new BadRequestException('Hanya notifikasi menunggu/gagal yang dapat dibatalkan');
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'CANCEL', entity: 'notification', entityId: id });
      return { ok: true };
    });
  }

  async resolveFollowup(u: TenantUser, id: string) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      await tx.notificationQueue.update({ where: { id }, data: { followupNeeded: false } });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'FOLLOWUP_DONE', entity: 'notification', entityId: id });
      return { ok: true };
    });
  }

  // ---- Template
  async templates(u: TenantUser) {
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      const rows = await tx.notificationTemplate.findMany();
      return {
        variables: TEMPLATE_VARIABLES,
        items: TYPES.map((t) => {
          const r = rows.find((x) => x.type === t);
          return { type: t, body: r?.body ?? DEFAULT_TEMPLATES[t], isActive: r?.isActive ?? true, isDefault: !r };
        }),
      };
    });
  }

  async saveTemplate(u: TenantUser, type: (typeof TYPES)[number], body: string) {
    const bad = [...body.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)].map((m) => m[1]).filter((v) => !(TEMPLATE_VARIABLES as readonly string[]).includes(v));
    if (bad.length) throw new BadRequestException(`Variabel tidak dikenal: ${[...new Set(bad)].join(', ')}`);
    if (!body.includes('{{nama_siswa}}')) throw new BadRequestException('Template harus memuat {{nama_siswa}}');
    return this.prisma.forTenant(u.tenantId, async (tx) => {
      await tx.notificationTemplate.upsert({
        where: { tenantId_type: { tenantId: u.tenantId, type } }, create: { tenantId: u.tenantId, type, body }, update: { body },
      });
      await this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'UPDATE_TEMPLATE', entity: 'notification_template', entityId: type });
      return { ok: true };
    });
  }

  /** Uji kirim ke satu nomor. Berhasil -> dicatat (WA_TEST_OK) sebagai syarat mengaktifkan notifikasi otomatis. */
  async test(u: TenantUser, phone: string) {
    const p = normalizeIdPhone(phone);
    if (!p) throw new BadRequestException('Nomor tidak valid');
    const tenant = await this.prisma.forTenant(u.tenantId, async (tx) => (await tx.tenant.findUnique({ where: { id: u.tenantId } }))!);
    const result = await this.delivery.sendTest(u.tenantId, tenant.name, p, tenant.waPhoneNumberId ?? undefined).catch((e: any) => { throw new BadRequestException(`Uji kirim gagal: ${e?.message ?? e}`); });
    await this.prisma.forTenant(u.tenantId, (tx) => this.audit.log(tx, { tenantId: u.tenantId, actorId: u.id, action: 'WA_TEST_OK', entity: 'whatsapp', data: { provider: result.provider, to: maskPhone(p) } }));
    return result;
  }
}
