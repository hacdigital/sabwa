import { Module } from '@nestjs/common';
import { DeliveryService } from './delivery.service';
import { QueueSyncService } from './queue.service';
import { createProvider, WHATSAPP_PROVIDER } from './whatsapp.provider';

/** Bagian notifikasi tanpa HTTP: dipakai oleh API dan oleh proses worker. */
@Module({
  providers: [QueueSyncService, DeliveryService, { provide: WHATSAPP_PROVIDER, useFactory: createProvider }],
  exports: [QueueSyncService, DeliveryService, WHATSAPP_PROVIDER],
})
export class NotificationsCoreModule {}
