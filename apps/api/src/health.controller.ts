import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { env } from './config/env';
import { Public } from './common/decorators';
import { SystemPrismaService } from './prisma/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private sys: SystemPrismaService) {}

  @Public()
  @Get()
  async check() {
    try { await this.sys.$queryRaw`SELECT 1`; } catch { throw new ServiceUnavailableException({ status: 'error', database: 'down' }); }
    return { status: 'ok', database: 'up', whatsappProvider: env.wa.provider, time: new Date().toISOString() };
  }
}
