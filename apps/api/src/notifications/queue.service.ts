import { Injectable } from '@nestjs/common';
import { computeScheduledAt, fromDbDate, toDbDate } from '../common/lib/time';
import { TenantAccess } from '../common/tenant-access.service';
import type { Tx } from '../common/types';
import { AuditService } from '../common/audit.service';

type Settings = NonNullable<Awaited<ReturnType<Tx['schoolSettings']['findUnique']>>>;
interface Rec { id: string; studentId: string; date: string; status: string }

/**
 * Menyinkronkan antrean notifikasi dengan data absensi. Dipanggil DI DALAM transaksi penyimpanan absensi,
 * sehingga antrean selalu konsisten dengan status absensi terbaru:
 *  - ALPA tanpa keterangan  -> baris PENDING dijadwalkan (idempoten lewat idempotency_key)
 *  - status berubah ke SAKIT/IZIN/HADIR sebelum terkirim -> baris dibatalkan
 *  - sudah terkirim lalu dikoreksi -> ditandai followup_needed untuk ditindaklanjuti admin
 */
@Injectable()
export class QueueSyncService {
  constructor(private access: TenantAccess, private audit: AuditService) {}

  async syncDaily(tx: Tx, tenantId: string, rec: Rec) {
    const s = await this.access.settings(tx, tenantId);
    if (!s.notificationsEnabled) return;
    const key = `${tenantId}:DAILY:${rec.studentId}:${rec.date}`;
    if (rec.status === 'ALPA' && s.dailyNotifEnabled) {
      await this.ensure(tx, tenantId, s, { key, type: 'DAILY_ABSENCE', studentId: rec.studentId, sourceId: rec.id, forDate: rec.date });
    } else await this.cancel(tx, tenantId, key, 'Absensi harian diubah');
  }

  async syncLesson(tx: Tx, tenantId: string, rec: Rec) {
    const s = await this.access.settings(tx, tenantId);
    if (!s.notificationsEnabled || !s.lessonNotifEnabled) return;
    if (s.digestMode) {
      const key = `${tenantId}:DIGEST:${rec.studentId}:${rec.date}`;
      const alpa = await tx.lessonRecord.count({ where: { studentId: rec.studentId, status: 'ALPA', session: { date: toDbDate(rec.date) } } });
      if (alpa > 0) await this.ensure(tx, tenantId, s, { key, type: 'DIGEST_ABSENCE', studentId: rec.studentId, sourceId: null, forDate: rec.date });
      else await this.cancel(tx, tenantId, key, 'Tidak ada lagi ALPA pada hari tersebut');
    } else {
      const key = `${tenantId}:LESSON:${rec.id}`;
      if (rec.status === 'ALPA') await this.ensure(tx, tenantId, s, { key, type: 'LESSON_ABSENCE', studentId: rec.studentId, sourceId: rec.id, forDate: rec.date });
      else await this.cancel(tx, tenantId, key, 'Absensi mapel diubah');
    }
  }

  /** Memilih kontak tujuan: utama dulu; wajib terverifikasi + setuju bila sekolah mensyaratkan. */
  async resolveContact(tx: Tx, studentId: string, requireVerified: boolean): Promise<{ id: string; phone: string } | { error: string }> {
    const contacts = await tx.parentContact.findMany({ where: { studentId }, orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }] });
    if (contacts.length === 0) return { error: 'Nomor orang tua/wali belum tersedia' };
    const ok = contacts.find((c) => !requireVerified || (c.isVerified && c.waConsent));
    if (!ok) return { error: 'Nomor orang tua belum terverifikasi atau belum menyetujui WhatsApp' };
    return { id: ok.id, phone: ok.phoneE164 };
  }

  private async ensure(tx: Tx, tenantId: string, s: Settings, p: { key: string; type: 'DAILY_ABSENCE' | 'LESSON_ABSENCE' | 'DIGEST_ABSENCE'; studentId: string; sourceId: string | null; forDate: string }) {
    const existing = await tx.notificationQueue.findUnique({ where: { idempotencyKey: p.key } });
    if (existing && existing.status !== 'CANCELLED') return; // sudah dijadwalkan/terkirim/gagal: jangan duplikasi
    const tz = await this.access.timezone(tx, tenantId);
    const scheduledAt = computeScheduledAt(p.forDate, s.sendTime, tz, new Date());
    const c = await this.resolveContact(tx, p.studentId, s.requireVerifiedPhone);
    const data = {
      status: 'error' in c ? ('FAILED' as const) : ('PENDING' as const),
      lastError: 'error' in c ? c.error : null,
      toPhone: 'error' in c ? null : c.phone,
      parentContactId: 'error' in c ? null : c.id,
      scheduledAt, attempts: 0, lockedAt: null, followupNeeded: false,
    };
    if (existing) await tx.notificationQueue.update({ where: { id: existing.id }, data });
    else await tx.notificationQueue.create({ data: { tenantId, type: p.type, studentId: p.studentId, sourceId: p.sourceId, forDate: toDbDate(p.forDate), idempotencyKey: p.key, ...data } });
  }

  private async cancel(tx: Tx, tenantId: string, key: string, reason: string) {
    const row = await tx.notificationQueue.findUnique({ where: { idempotencyKey: key } });
    if (!row) return;
    if (['PENDING', 'PROCESSING', 'FAILED'].includes(row.status)) {
      await tx.notificationQueue.update({ where: { id: row.id }, data: { status: 'CANCELLED', lastError: reason } });
    } else if (['SENT', 'DELIVERED'].includes(row.status) && !row.followupNeeded) {
      // Pesan sudah di tangan orang tua: tidak bisa ditarik. Beri tanda agar sekolah menghubungi orang tua.
      await tx.notificationQueue.update({ where: { id: row.id }, data: { followupNeeded: true } });
      await this.audit.log(tx, { tenantId, action: 'NOTIF_CORRECTION_AFTER_SEND', entity: 'notification', entityId: row.id, data: { forDate: fromDbDate(row.forDate), reason } });
    }
  }
}
