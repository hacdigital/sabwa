import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { IsBoolean, IsEmail, IsEnum, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { CurrentUser, Roles } from '../common/decorators';
import type { AuthUser } from '../common/types';
import { PlatformService } from './platform.service';

class TenantDto {
  @IsString() @MinLength(3) @MaxLength(150) name: string;
  @Matches(/^[a-z0-9][a-z0-9-]{1,62}$/, { message: 'Slug hanya huruf kecil, angka, dan tanda hubung' }) slug: string;
  @IsString() @MinLength(2) @MaxLength(120) adminName: string;
  @IsEmail() adminEmail: string;
  @IsOptional() @IsString() planCode?: string;
  @IsOptional() @IsInt() @Min(1) @Max(365) trialDays?: number;
  @IsOptional() @IsString() timezone?: string;
}
class RegPatchDto {
  @IsOptional() @IsEnum(['BARU', 'DIHUBUNGI', 'DEMO', 'AKTIF', 'DITOLAK']) status?: string;
  @IsOptional() @IsString() @MaxLength(1000) handledNote?: string;
}
class ActiveDto { @IsBoolean() isActive: boolean; }
class SubDto {
  @IsOptional() @IsString() planCode?: string;
  @IsOptional() @IsEnum(['TRIAL', 'ACTIVE', 'PAST_DUE', 'SUSPENDED', 'CANCELLED', 'EXPIRED']) status?: any;
  @IsOptional() @IsInt() @Min(1) @Max(730) periodDays?: number;
}
class PlanDto {
  @IsString() @MinLength(2) @MaxLength(20) code: string;
  @IsString() @MaxLength(60) name: string;
  @IsInt() @Min(0) priceIdr: number;
  @IsInt() @Min(1) maxStudents: number;
  @IsInt() @Min(1) maxUsers: number;
  @IsInt() @Min(0) waQuotaMonthly: number;
}
class PlanPatchDto {
  @IsOptional() @IsString() @MaxLength(60) name?: string;
  @IsOptional() @IsInt() @Min(0) priceIdr?: number;
  @IsOptional() @IsInt() @Min(1) maxStudents?: number;
  @IsOptional() @IsInt() @Min(1) maxUsers?: number;
  @IsOptional() @IsInt() @Min(0) waQuotaMonthly?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
class PaymentDto { @IsInt() @Min(0) amountIdr: number; @IsOptional() @IsString() @MaxLength(100) providerRef?: string; }
class PaidDto { @IsOptional() @IsInt() @Min(1) @Max(730) periodDays?: number; }

@Roles('PLATFORM_ADMIN')
@Controller('platform')
export class PlatformController {
  constructor(private s: PlatformService) {}

  @Get('overview') overview() { return this.s.overview(); }
  @Get('tenants') tenants(@Query('q') q?: string) { return this.s.tenants(q); }
  @Post('tenants') create(@CurrentUser() u: AuthUser, @Body() d: TenantDto) { return this.s.createTenant(u, d); }
  @Patch('tenants/:id/active') active(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: ActiveDto) { return this.s.setTenantActive(u, id, d.isActive); }
  @Post('tenants/:id/subscription') sub(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: SubDto) { return this.s.changeSubscription(u, id, d); }
  @Get('tenants/:id/subscription-events') events(@Param('id', ParseUUIDPipe) id: string) { return this.s.subscriptionEvents(id); }
  @Get('tenants/:id/payments') payments(@Param('id', ParseUUIDPipe) id: string) { return this.s.payments(id); }
  @Post('tenants/:id/payments') createPayment(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: PaymentDto) { return this.s.createPayment(u, id, d); }
  @Post('payments/:id/mark-paid') paid(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: PaidDto) { return this.s.markPaid(u, id, d.periodDays); }
  @Get('plans') plans() { return this.s.plans(); }
  @Post('plans') createPlan(@CurrentUser() u: AuthUser, @Body() d: PlanDto) { return this.s.createPlan(u, d); }
  @Patch('plans/:id') updatePlan(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: PlanPatchDto) { return this.s.updatePlan(u, id, d); }
  @Get('logs') logs() { return this.s.logs(); }
  @Get('registrations') registrations(@Query('status') status?: string) { return this.s.registrations(status); }
  @Patch('registrations/:id') updateRegistration(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: RegPatchDto) { return this.s.updateRegistration(u, id, d); }
}
