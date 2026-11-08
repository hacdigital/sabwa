import { Injectable, Logger } from '@nestjs/common';
import { SystemPrismaService } from '../prisma/prisma.service';

/** Siklus langganan otomatis (dijalankan worker): TRIAL habis -> EXPIRED; ACTIVE lewat masa -> PAST_DUE -> (7 hari) SUSPENDED. */
@Injectable()
export class SubscriptionLifecycle {
  private log = new Logger('SubscriptionLifecycle');
  constructor(private sys: SystemPrismaService) {}

  async run(): Promise<void> {
    const a = await this.sys.$executeRaw`UPDATE subscriptions SET status = 'EXPIRED', updated_at = now() WHERE status = 'TRIAL' AND trial_ends_at < now()`;
    const b = await this.sys.$executeRaw`UPDATE subscriptions SET status = 'PAST_DUE', updated_at = now() WHERE status = 'ACTIVE' AND current_period_end < now()`;
    const c = await this.sys.$executeRaw`UPDATE subscriptions SET status = 'SUSPENDED', updated_at = now() WHERE status = 'PAST_DUE' AND current_period_end < now() - interval '7 days'`;
    if (a + b + c > 0) this.log.warn(`Langganan diperbarui: ${a} kedaluwarsa, ${b} jatuh tempo, ${c} ditangguhkan`);
  }
}
