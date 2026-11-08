import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { env } from '../config/env';
import { PrismaService, SystemPrismaService } from '../prisma/prisma.service';
import { AuditService } from './audit.service';
import { JwtAuthGuard } from './guards';
import { PlanLimits } from './plan-limits.service';
import { TenantAccess } from './tenant-access.service';

@Global()
@Module({
  imports: [JwtModule.register({ secret: env.jwtSecret, signOptions: { expiresIn: `${env.sessionHours}h` } })],
  providers: [PrismaService, SystemPrismaService, AuditService, TenantAccess, PlanLimits, JwtAuthGuard],
  exports: [JwtModule, PrismaService, SystemPrismaService, AuditService, TenantAccess, PlanLimits, JwtAuthGuard],
})
export class CoreModule {}
