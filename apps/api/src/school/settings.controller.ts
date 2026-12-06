import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsInt, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { Roles, TenantCtx } from '../common/decorators';
import type { TenantUser } from '../common/types';
import { SettingsService } from './settings.service';

class SettingsDto {
  @IsOptional() @IsBoolean() notificationsEnabled?: boolean;
  @IsOptional() @IsBoolean() dailyNotifEnabled?: boolean;
  @IsOptional() @IsBoolean() lessonNotifEnabled?: boolean;
  @IsOptional() @IsBoolean() digestMode?: boolean;
  @IsOptional() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'Jam kirim harus berformat HH:mm' }) sendTime?: string;
  @IsOptional() @IsBoolean() requireVerifiedPhone?: boolean;
  @IsOptional() @IsInt() @Min(1) @Max(10) maxAttempts?: number;
  @IsOptional() @IsInt() @Min(0) @Max(720) editWindowHours?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(1000) gradeMin?: number;
  @IsOptional() @IsNumber() @Min(1) @Max(1000) gradeMax?: number;
  @IsOptional() @IsInt() @Min(1) @Max(100) absenceAlertPercent?: number;
  @IsOptional() @IsArray() @ArrayMinSize(1) @ArrayMaxSize(7) @IsInt({ each: true }) @Min(1, { each: true }) @Max(7, { each: true }) teachingDays?: number[];
}
class ProfileDto {
  @IsOptional() @IsString() @MaxLength(150) name?: string;
  @IsOptional() @IsString() @MaxLength(30) npsn?: string;
  @IsOptional() @IsString() @MaxLength(300) address?: string;
  @IsOptional() @IsString() @MaxLength(30) phone?: string;
}

@Controller('school')
export class SettingsController {
  constructor(private s: SettingsService) {}

  @Roles('ADMIN', 'KEPSEK') @Get('settings') get(@TenantCtx() u: TenantUser) { return this.s.get(u); }
  @Roles('ADMIN') @Patch('settings') update(@TenantCtx() u: TenantUser, @Body() d: SettingsDto) { return this.s.update(u, d); }
  @Roles('ADMIN', 'KEPSEK') @Get('profile') profile(@TenantCtx() u: TenantUser) { return this.s.profile(u); }
  @Roles('ADMIN') @Patch('profile') updateProfile(@TenantCtx() u: TenantUser, @Body() d: ProfileDto) { return this.s.updateProfile(u, d); }
  @Roles('ADMIN') @Get('onboarding') onboarding(@TenantCtx() u: TenantUser) { return this.s.onboarding(u); }
}
