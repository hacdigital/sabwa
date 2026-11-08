import { Module } from '@nestjs/common';
import { CoreModule } from '../common/core.module';
import { SubscriptionLifecycle } from '../platform/lifecycle.service';
import { NotificationsCoreModule } from '../notifications/notifications.core.module';

@Module({ imports: [CoreModule, NotificationsCoreModule], providers: [SubscriptionLifecycle] })
export class WorkerModule {}
