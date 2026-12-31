import { Inject, Injectable, Logger } from '@nestjs/common';
import { env } from '../config/env';
import { backoffDelayMs } from '../common/lib/backoff';
import { DEFAULT_TEMPLATES, joinList, renderTemplate } from '../common/lib/message';
import { maskPhone } from '../common/lib/phone';
import { dateInTz, fromDbDate, zonedToUtc } from '../common/lib/time';
import { TenantAccess } from '../common/tenant-access.service';
import { PlanLimits } from '../common/plan-limits.service';
import type { Tx } from '../common/types';
import { PrismaService, SystemPrismaService } from '../prisma/prisma.service';
import { QueueSyncService } from './queue.service';
import { WaError, WaMessage, WHATSAPP_PROVIDER, WhatsAppProvider } from './whatsapp.provider';

type Plan = { kind: 'send'; msg: WaMessage; contactId: string | null } | { kind: 'cancel'; reason: string } | { kind: 'fail'; reason: string } | { kind: 'defer'; until: Date; reason: string };

const lessonInclude = { session: { include: { schedule: { include: { assignment: { include: { subject: true, class: true } } } } } } } as const;

/**
 * Pengiriman notifikasi. Alur satu pesan (id dari antrean):
 *  1. fase-1 (transaksi tenant): validasi ulang sumber (masih ALPA?), kontak, kuota; susun teks; naikkan attempts
 *  2. kirim ke penyedia (di luar transaksi database)
 *  3. fase-2 (transaksi tenant): catat percobaan; SENT, atau jadwalkan ulang (backoff) / gagal permanen
 * Jaminan: at-least-once. Bila proses mati tepat setelah penyedia menerima pesan tetapi sebelum fase-2,
 * pesan dapat terkirim ulang setelah kunci basi dilepas. Penyedia WhatsApp tidak menyediakan idempotency key.
 */
@Injectable()
export class DeliveryService {
  private log = new Logger('Delivery');
  constructor(
    private prisma: PrismaService, private sys: SystemPrismaService, private limits: PlanLimits, private qs: QueueSyncService, private access: TenantAccess,
    @Inject(WHATSAPP_PROVIDER) private provider: WhatsAppProvider,
  ) {}

  /** Mengklaim pesan yang jatuh tempo (aman untuk beberapa worker: FOR UPDATE SKIP LOCKED). */
  async claimDue(limit: number): Promise<{ id: string; tenantId: string }[]> {
    await this.sys.$executeRaw`
      UPDATE notification_queue SET status = 'PENDING', locked_at = NULL, updated_at = now()
      WHERE status = 'PROCESSING' AND locked_at < now() - make_interval(mins => ${env.worker.staleLockMinutes}::int)`;
    const rows = await this.sys.$queryRaw<{ id: string; tenant_id: string }[]>`
      UPDATE notification_queue SET status = 'PROCESSING', locked_at = now(), updated_at = now()
      WHERE id IN (
        SELECT id FROM notification_queue WHERE status = 'PENDING' AND scheduled_at <= now()
          AND tenant_id IN (SELECT id FROM tenants WHERE is_active)
        ORDER BY scheduled_at LIMIT ${limit} FOR UPDATE SKIP LOCKED)
      RETURNING id, tenant_id`;
    return rows.map((r) => ({ id: r.id, tenantId: r.tenant_id }));
  }

  async processOne(id: string, tenantId: string): Promise<void> {
    // ---- fase 1
    const phase1 = await this.prisma.forTenant(tenantId, async (tx) => {
      const row = await tx.notificationQueue.findUnique({ where: { id } });
      if (!row || row.status !== 'PROCESSING') return null;
      const settings = await tx.schoolSettings.findUnique({ where: { tenantId } });
      const plan = await this.plan(tx, tenantId, row, settings);
      if (plan.kind === 'cancel') await tx.notificationQueue.update({ where: { id }, data: { status: 'CANCELLED', lastError: plan.reason, lockedAt: null } });
      else if (plan.kind === 'defer') await tx.notificationQueue.update({ where: { id }, data: { status: 'PENDING', scheduledAt: plan.until, lastError: plan.reason, lockedAt: null } });
      else if (plan.kind === 'fail') await tx.notificationQueue.update({ where: { id }, data: { status: 'FAILED', lastError: plan.reason, lockedAt: null } });
      else await tx.notificationQueue.update({ where: { id }, data: { attempts: { increment: 1 }, toPhone: plan.msg.to, parentContactId: plan.contactId } });
      return { plan, attemptNo: row.attempts + 1, maxAttempts: settings?.maxAttempts ?? 5 };
    });
    if (!phase1 || phase1.plan.kind !== 'send') return;

    // ---- kirim
    let messageId: string | null = null;
    let error: WaError | null = null;
    let response: unknown;
    try {
      const r = await this.provider.send(phase1.plan.msg);
      messageId = r.messageId;
      response = r.raw ?? { messageId };
    } catch (e: any) {
      error = e instanceof WaError ? e : new WaError(String(e?.message ?? e), true);
      response = error.detail;
    }

    // ---- fase 2
    await this.prisma.forTenant(tenantId, async (tx) => {
      await tx.notificationAttempt.create({
        data: { tenantId, queueId: id, attemptNo: phase1.attemptNo, ok: !error, response: (response ?? null) as any, error: error ? error.message.slice(0, 500) : null },
      });
      if (!error) {
        await tx.notificationQueue.update({ where: { id }, data: { status: 'SENT', sentAt: new Date(), providerMessageId: messageId, lastError: null, lockedAt: null } });
        return;
      }
      const exhausted = phase1.attemptNo >= phase1.maxAttempts;
      if (error.retryable && !exhausted) {
        const delay = Math.max(error.retryAfterMs ?? 0, backoffDelayMs(phase1.attemptNo));
        await tx.notificationQueue.update({ where: { id }, data: { status: 'PENDING', scheduledAt: new Date(Date.now() + delay), lastError: error.message.slice(0, 500), lockedAt: null } });
      } else {
        // Gagal permanen / percobaan habis = "dead letter": tetap tersimpan sebagai FAILED, admin dapat mencoba ulang manual.
        await tx.notificationQueue.update({ where: { id }, data: { status: 'FAILED', lastError: (exhausted && error.retryable ? 'Percobaan habis: ' : '') + error.message.slice(0, 480), lockedAt: null } });
      }
    });
  }

  /** Validasi ulang + penyusunan pesan. TIDAK mengirim apa pun. */
  private async plan(tx: Tx, tenantId: string, row: any, settings: any): Promise<Plan> {
    if (!settings?.notificationsEnabled) return { kind: 'cancel', reason: 'Notifikasi otomatis sedang dinonaktifkan' };
    const date = fromDbDate(row.forDate);

    // kuota paket (kuota habis bukan kesalahan pesan: admin dapat mencoba ulang setelah kuota bertambah)
    const sub = await this.limits.currentPlan(tx, tenantId);
    if (!sub) return { kind: 'cancel', reason: 'Langganan tidak aktif' };
    if ((await this.limits.waUsageThisMonth(tx)) >= sub.plan.waQuotaMonthly) return { kind: 'fail', reason: 'Kuota WhatsApp bulan ini habis' };

    // kontak (dievaluasi ulang karena bisa berubah sejak absensi disimpan)
    const c = await this.qs.resolveContact(tx, row.studentId, settings.requireVerifiedPhone);
    if ('error' in c) return { kind: 'fail', reason: c.error };

    const student = await tx.studentProfile.findUnique({ where: { id: row.studentId } });
    const tenant = await tx.tenant.findUnique({ where: { id: tenantId } });
    if (!student || student.deletedAt || !tenant) return { kind: 'cancel', reason: 'Siswa tidak aktif' };
    if (!tenant.isActive) return { kind: 'cancel', reason: 'Sekolah dinonaktifkan oleh pengelola' };

    // Jangan pernah mengirim pada hari libur (akhir pekan / libur nasional): tunda ke jam kirim pada hari ajar berikutnya.
    const today = dateInTz(new Date(), tenant.timezone);
    if (await this.access.nonTeachingReason(tx, tenantId, today)) {
      const set = await this.access.settings(tx, tenantId);
      for (let i = 1; i <= 30; i++) {
        const next = dateInTz(new Date(Date.now() + i * 86_400_000), tenant.timezone);
        if (!(await this.access.nonTeachingReason(tx, tenantId, next))) return { kind: 'defer', until: zonedToUtc(next, set.sendTime, tenant.timezone), reason: 'Ditunda: hari ini bukan hari ajar (libur)' };
      }
      return { kind: 'cancel', reason: 'Tidak ada hari ajar dalam 30 hari ke depan' };
    }
    if (env.wa.provider === 'meta' && tenant.waStatus !== 'CONNECTED') return { kind: 'fail', reason: `WhatsApp sekolah belum tersambung. Hubungi pengelola ${env.appName}.` };

    const vars: Record<string, string> = { nama_siswa: student.fullName, tanggal: date, nama_sekolah: tenant.name };
    let detail = 'kehadiran harian sekolah';
    let templateName = env.wa.templateDaily;

    if (row.type === 'DAILY_ABSENCE') {
      const d = await tx.dailyAttendance.findUnique({ where: { id: row.sourceId ?? '' } });
      if (!d || d.status !== 'ALPA') return { kind: 'cancel', reason: 'Status absensi harian sudah berubah' };
    } else if (row.type === 'LESSON_ABSENCE') {
      const l = await tx.lessonRecord.findUnique({ where: { id: row.sourceId ?? '' }, include: lessonInclude });
      if (!l || l.status !== 'ALPA') return { kind: 'cancel', reason: 'Status absensi mapel sudah berubah' };
      const a = l.session.schedule.assignment;
      vars.mapel = a.subject.name; vars.kelas = a.class.name;
      detail = `${a.subject.name}, kelas ${a.class.name}`;
      templateName = env.wa.templateLesson;
    } else {
      const list = await tx.lessonRecord.findMany({ where: { studentId: row.studentId, status: 'ALPA', session: { date: row.forDate } }, include: lessonInclude });
      if (list.length === 0) return { kind: 'cancel', reason: 'Tidak ada lagi ALPA pada hari tersebut' };
      vars.mapel = joinList(list.map((x) => x.session.schedule.assignment.subject.name));
      vars.kelas = list[0].session.schedule.assignment.class.name;
      detail = vars.mapel;
      templateName = env.wa.templateDigest;
    }

    const tpl = await tx.notificationTemplate.findUnique({ where: { tenantId_type: { tenantId, type: row.type } } });
    const body = tpl?.isActive === false ? DEFAULT_TEMPLATES[row.type as keyof typeof DEFAULT_TEMPLATES] : tpl?.body ?? DEFAULT_TEMPLATES[row.type as keyof typeof DEFAULT_TEMPLATES];
    const msg: WaMessage = {
      to: c.phone,
      fromPhoneNumberId: tenant.waPhoneNumberId ?? undefined,
      text: renderTemplate(body, vars),
      template: templateName ? { name: templateName, language: env.wa.templateLanguage, params: [student.fullName, date.split('-').reverse().join('-'), detail, tenant.name] } : undefined,
    };
    return { kind: 'send', msg, contactId: c.id };
  }

  /** Dipanggil worker secara berkala. */
  async tick(): Promise<number> {
    const batch = await this.claimDue(env.worker.batchSize);
    for (const item of batch) {
      try { await this.processOne(item.id, item.tenantId); }
      catch (e: any) {
        this.log.error(`Gagal memproses ${item.id}: ${e?.message}`);
        // kembalikan ke antrean dengan jeda agar tidak macet pada status PROCESSING
        await this.sys.notificationQueue.updateMany({ where: { id: item.id, status: 'PROCESSING' }, data: { status: 'PENDING', lockedAt: null, scheduledAt: new Date(Date.now() + 5 * 60_000), lastError: `Galat internal: ${String(e?.message).slice(0, 200)}` } });
      }
      if (env.worker.sendIntervalMs > 0) await new Promise((r) => setTimeout(r, env.worker.sendIntervalMs)); // pembatas laju sederhana
    }
    return batch.length;
  }

  async sendTest(tenantId: string, tenantName: string, phoneE164: string, fromPhoneNumberId?: string) {
    const date = new Date().toISOString().slice(0, 10);
    const msg: WaMessage = {
      to: phoneE164,
      fromPhoneNumberId,
      text: `Pesan uji dari ${tenantName}. Bila Anda menerima pesan ini, notifikasi WhatsApp sekolah berfungsi.`,
      template: env.wa.templateDaily ? { name: env.wa.templateDaily, language: env.wa.templateLanguage, params: ['Siswa Uji', date.split('-').reverse().join('-'), 'pesan uji coba', tenantName] } : undefined,
    };
    const r = await this.provider.send(msg);
    this.log.log(`Uji kirim ke ${maskPhone(phoneE164)} berhasil (${this.provider.name})`);
    return { provider: this.provider.name, messageId: r.messageId };
  }
}
