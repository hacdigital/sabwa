import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AttendanceModule } from './attendance/attendance.module';
import { AuthModule } from './auth/auth.module';
import { CoreModule } from './common/core.module';
import { JwtAuthGuard, OriginGuard, RolesGuard } from './common/guards';
import { GradesModule } from './grades/grades.module';
import { HealthController } from './health.controller';
import { NotificationsModule } from './notifications/notifications.module';
import { PlatformModule } from './platform/platform.module';
import { PublicModule } from './public/public.module';
import { ReportsModule } from './reports/reports.module';
import { SchoolModule } from './school/school.module';

@Module({
  imports: [
    CoreModule,
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]),
    AuthModule, PublicModule, PlatformModule, SchoolModule, AttendanceModule, GradesModule, ReportsModule, NotificationsModule,
  ],
  controllers: [HealthController],
  providers: [
    // Urutan penting: throttle -> cek asal (CSRF) -> autentikasi -> otorisasi role
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_GUARD, useExisting: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
