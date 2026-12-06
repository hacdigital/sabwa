import { Module } from '@nestjs/common';
import { NotificationsCoreModule } from '../notifications/notifications.core.module';
import { SchoolModule } from '../school/school.module';
import { PlatformController } from './platform.controller';
import { PlatformService } from './platform.service';

@Module({ imports: [SchoolModule, NotificationsCoreModule], controllers: [PlatformController], providers: [PlatformService] })
export class PlatformModule {}
