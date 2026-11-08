import { BadRequestException, Controller, Get, HttpCode, Logger, Post, Query, Req, UnauthorizedException } from '@nestjs/common';
import { Public } from '../common/decorators';
import { verifyMetaSignature } from '../common/lib/signature';
import { env } from '../config/env';
import { SystemPrismaService } from '../prisma/prisma.service';

/** Webhook WhatsApp Cloud API: verifikasi langganan (GET) dan status pesan (POST, wajib bertanda tangan HMAC). */
@Controller('webhooks/whatsapp')
export class WebhookController {
  private log = new Logger('WhatsAppWebhook');
  constructor(private sys: SystemPrismaService) {}

  @Public()
  @Get()
  verify(@Query('hub.mode') mode: string, @Query('hub.verify_token') token: string, @Query('hub.challenge') challenge: string) {
    if (mode === 'subscribe' && env.wa.verifyToken && token === env.wa.verifyToken) return challenge;
    throw new UnauthorizedException();
  }

  @Public()
  @Post()
  @HttpCode(200)
  async receive(@Req() req: any) {
    const raw: Buffer | undefined = req.rawBody;
    if (!raw || !verifyMetaSignature(raw, req.headers['x-hub-signature-256'], env.wa.appSecret)) throw new UnauthorizedException('Tanda tangan tidak valid');
    const payload = req.body;
    if (payload?.object !== 'whatsapp_business_account') throw new BadRequestException();

    for (const entry of payload.entry ?? []) {
      for (const change of entry.changes ?? []) {
        for (const st of change.value?.statuses ?? []) await this.applyStatus(st);
      }
    }
    return { ok: true };
  }

  private async applyStatus(st: { id?: string; status?: string; errors?: { title?: string; message?: string }[] }) {
    if (!st.id || !st.status) return;
    const row = await this.sys.notificationQueue.findFirst({ where: { providerMessageId: st.id } });
    if (!row) return;
    if (st.status === 'delivered' || st.status === 'read') {
      if (row.status !== 'DELIVERED') await this.sys.notificationQueue.update({ where: { id: row.id }, data: { status: 'DELIVERED', deliveredAt: new Date() } });
    } else if (st.status === 'failed') {
      const msg = st.errors?.[0]?.message ?? st.errors?.[0]?.title ?? 'Gagal dikirim oleh WhatsApp';
      await this.sys.notificationQueue.update({ where: { id: row.id }, data: { status: 'FAILED', lastError: msg.slice(0, 500) } });
      this.log.warn(`Pesan ${row.id} gagal menurut webhook`);
    }
  }
}
