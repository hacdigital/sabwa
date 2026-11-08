import { ForbiddenException, Injectable } from '@nestjs/common';
import type { Tx } from './types';

@Injectable()
export class PlanLimits {
  async currentPlan(tx: Tx, tenantId: string) {
    const sub = await tx.subscription.findFirst({
      where: { tenantId, status: { in: ['TRIAL', 'ACTIVE', 'PAST_DUE'] } },
      include: { plan: true },
    });
    return sub ?? null;
  }

  async assertStudentQuota(tx: Tx, tenantId: string, adding = 1) {
    const sub = await this.currentPlan(tx, tenantId);
    if (!sub) throw new ForbiddenException('Langganan tidak aktif');
    const used = await tx.studentProfile.count({ where: { deletedAt: null, status: 'AKTIF' } });
    if (used + adding > sub.plan.maxStudents) {
      throw new ForbiddenException(`Batas siswa paket ${sub.plan.name} (${sub.plan.maxStudents}) terlampaui`);
    }
  }

  async assertUserQuota(tx: Tx, tenantId: string, adding = 1) {
    const sub = await this.currentPlan(tx, tenantId);
    if (!sub) throw new ForbiddenException('Langganan tidak aktif');
    const used = await tx.user.count({ where: { deletedAt: null, isActive: true } });
    if (used + adding > sub.plan.maxUsers) {
      throw new ForbiddenException(`Batas pengguna paket ${sub.plan.name} (${sub.plan.maxUsers}) terlampaui`);
    }
  }

  /** Sisa kuota WhatsApp bulan berjalan (zona waktu server cukup untuk batas bulan). */
  async waUsageThisMonth(tx: Tx): Promise<number> {
    const now = new Date();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    return tx.notificationQueue.count({ where: { status: { in: ['SENT', 'DELIVERED'] }, sentAt: { gte: start } } });
  }
}
