import { Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';
import { NotificationsCoreModule } from './notifications.core.module';
import { NotificationsService } from './notifications.service';
import { WebhookController } from './webhook.controller';

@Module({
  imports: [NotificationsCoreModule],
  controllers: [NotificationsController, WebhookController],
  providers: [NotificationsService],
  exports: [NotificationsCoreModule],
})
export class NotificationsModule {}
