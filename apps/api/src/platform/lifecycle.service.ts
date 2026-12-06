import { Injectable, Logger } from '@nestjs/common';
import { SystemPrismaService } from '../prisma/prisma.service';

/**
 * Siklus langganan (dijalankan worker). SENGAJA TIDAK MENGUBAH APA PUN.
 * Aturan produk: sistem tidak pernah menonaktifkan sekolah atau mengubah status langganan karena jatuh tempo.
 * Hanya super admin yang bisa menonaktifkan (lihat PlatformService.deactivate). Jatuh tempo hanya ditampilkan sebagai pengingat.
 * Di sini hanya mencatat ringkasan ke log agar terlihat di worker.
 */
@Injectable()
export class SubscriptionLifecycle {
  private log = new Logger('SubscriptionLifecycle');
  constructor(private sys: SystemPrismaService) {}

  async run(): Promise<void> {
    const rows = await this.sys.$queryRaw<{ overdue: bigint }[]>`
      SELECT count(*) AS overdue FROM (
        SELECT DISTINCT ON (tenant_id) tenant_id, ends_at FROM service_periods ORDER BY tenant_id, ends_at DESC
      ) p JOIN tenants t ON t.id = p.tenant_id WHERE t.is_active AND p.ends_at < now() - interval '1 day'`;
    const n = Number(rows[0]?.overdue ?? 0);
    if (n > 0) this.log.warn(`${n} sekolah melewati jatuh tempo dan menunggu keputusan super admin (tidak ada yang dinonaktifkan otomatis).`);
  }
}
