import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Res, StreamableFile } from '@nestjs/common';
import { IsBoolean, IsEmail, IsEnum, IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import type { Response } from 'express';
import { CurrentUser, Roles } from '../common/decorators';
import type { AuthUser } from '../common/types';
import { PlatformService } from './platform.service';
import { ContactDto, ContactPatchDto, MoveDto, StudentDto, StudentPatchDto, VerifyDto } from '../school/people.controller';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

class TenantDto {
  @IsString() @MinLength(3) @MaxLength(150) name: string;
  @Matches(/^[a-z0-9][a-z0-9-]{1,62}$/, { message: 'Slug hanya huruf kecil, angka, dan tanda hubung' }) slug: string;
  @IsString() @MinLength(2) @MaxLength(120) adminName: string;
  @IsEmail() adminEmail: string;
  @IsOptional() @IsString() @MaxLength(20) npsn?: string;
  @IsOptional() @IsString() @MaxLength(300) address?: string;
  @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @IsOptional() @IsUUID() registrationId?: string;
}
class TenantPatchDto {
  @IsOptional() @IsString() @MinLength(3) @MaxLength(150) name?: string;
  @IsOptional() @IsString() @MaxLength(20) npsn?: string;
  @IsOptional() @IsString() @MaxLength(300) address?: string;
  @IsOptional() @IsString() @MaxLength(30) phone?: string;
}
class BillDto {
  @IsOptional() @IsInt() @Min(0) @Max(2_000_000_000) amountIdr?: number;
  @IsOptional() @IsString() @MaxLength(300) note?: string;
}
class WaDto {
  @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @IsOptional() @IsString() @MaxLength(30) phoneNumberId?: string;
  @IsOptional() @IsString() @MaxLength(30) testTo?: string;
}
class NoteDto { @IsOptional() @IsString() @MaxLength(300) note?: string; }
class UserCreateDto {
  @IsString() @MinLength(2) @MaxLength(120) fullName: string;
  @IsEmail() email: string;
  @IsEnum(['ADMIN', 'KEPSEK', 'GURU']) role: 'ADMIN' | 'KEPSEK' | 'GURU';
  @IsOptional() @IsString() @MaxLength(128) password?: string;
  @IsOptional() @IsString() @MaxLength(30) nip?: string;
}
class UserPatchDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120) fullName?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsString() @MaxLength(30) nip?: string;
}
class PasswordDto { @IsOptional() @IsString() @MaxLength(128) password?: string; }
class RegPatchDto {
  @IsOptional() @IsEnum(['BARU', 'DIHUBUNGI', 'DEMO', 'AKTIF', 'DITOLAK']) status?: string;
  @IsOptional() @IsString() @MaxLength(1000) handledNote?: string;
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

/** Semua rute di sini khusus super admin (PLATFORM_ADMIN). */
@Roles('PLATFORM_ADMIN')
@Controller('platform')
export class PlatformController {
  constructor(private s: PlatformService) {}

  @Get('overview') overview() { return this.s.overview(); }

  // sekolah
  @Get('tenants') tenants(@Query('q') q?: string) { return this.s.tenants(q); }
  @Post('tenants') create(@CurrentUser() u: AuthUser, @Body() d: TenantDto) { return this.s.createTenant(u, d); }
  @Get('tenants/:id') detail(@Param('id', ParseUUIDPipe) id: string) { return this.s.tenantDetail(id); }
  @Patch('tenants/:id') update(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: TenantPatchDto) { return this.s.updateTenant(u, id, d); }

  // aktivasi / perpanjangan / nonaktif (hanya dari sini sekolah berubah status)
  @Post('tenants/:id/activate') activate(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: BillDto) { return this.s.activate(u, id, d); }
  @Post('tenants/:id/renew') renew(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: BillDto) { return this.s.renew(u, id, d); }
  @Post('tenants/:id/deactivate') deactivate(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: NoteDto) { return this.s.deactivate(u, id, d); }

  // sambungan WhatsApp sekolah
  @Post('tenants/:id/wa/connect') waConnect(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: WaDto) { return this.s.connectWa(u, id, d); }
  @Post('tenants/:id/wa/disconnect') waDisconnect(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.s.disconnectWa(u, id); }

  // data sekolah: siswa, kelas, orang tua (CRUD penuh oleh super admin)
  @Get('tenants/:id/classes') classes(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.s.classes(u, id); }
  @Get('tenants/:id/students')
  students(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Query('q') q?: string, @Query('classId') classId?: string, @Query('status') status?: string, @Query('page') page?: string) {
    return this.s.students(u, id, { q, classId, status, page: page ? Number(page) : undefined, pageSize: 25 });
  }
  @Post('tenants/:id/students') createStudent(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: StudentDto) { return this.s.createStudent(u, id, d); }
  @Patch('tenants/:id/students/:sid') updateStudent(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Param('sid', ParseUUIDPipe) sid: string, @Body() d: StudentPatchDto) { return this.s.updateStudent(u, id, sid, d); }
  @Delete('tenants/:id/students/:sid') deleteStudent(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Param('sid', ParseUUIDPipe) sid: string) { return this.s.deleteStudent(u, id, sid); }
  @Post('tenants/:id/students/:sid/class') moveStudent(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Param('sid', ParseUUIDPipe) sid: string, @Body() d: MoveDto) { return this.s.moveStudent(u, id, sid, d.classId); }
  @Post('tenants/:id/students/:sid/contacts') addContact(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Param('sid', ParseUUIDPipe) sid: string, @Body() d: ContactDto) { return this.s.addContact(u, id, sid, d); }
  @Patch('tenants/:id/contacts/:cid') updateContact(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Param('cid', ParseUUIDPipe) cid: string, @Body() d: ContactPatchDto) { return this.s.updateContact(u, id, cid, d); }
  @Post('tenants/:id/contacts/:cid/verify') verifyContact(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Param('cid', ParseUUIDPipe) cid: string, @Body() d: VerifyDto) { return this.s.verifyContact(u, id, cid, d); }
  @Delete('tenants/:id/contacts/:cid') removeContact(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Param('cid') cid: string) { return this.s.removeContact(u, id, cid); }

  // akun pengguna sekolah
  @Get('tenants/:id/users') users(@Param('id', ParseUUIDPipe) id: string) { return this.s.listUsers(id); }
  @Post('tenants/:id/users') createUser(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: UserCreateDto) { return this.s.createUser(u, id, d); }
  @Patch('users/:uid') updateUser(@CurrentUser() u: AuthUser, @Param('uid', ParseUUIDPipe) uid: string, @Body() d: UserPatchDto) { return this.s.updateUser(u, uid, d); }
  @Post('users/:uid/password') password(@CurrentUser() u: AuthUser, @Param('uid', ParseUUIDPipe) uid: string, @Body() d: PasswordDto) { return this.s.setPassword(u, uid, d); }
  @Delete('users/:uid') deleteUser(@CurrentUser() u: AuthUser, @Param('uid', ParseUUIDPipe) uid: string) { return this.s.deleteUser(u, uid); }

  // laporan lengkap per sekolah
  @Get('tenants/:id/report')
  async report(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Res({ passthrough: true }) res: Response) {
    const { buf, filename } = await this.s.schoolReport(u, id);
    res.set({ 'Content-Type': XLSX, 'Content-Disposition': `attachment; filename="${filename}"`, 'Cache-Control': 'no-store' });
    return new StreamableFile(buf);
  }

  // paket (batas siswa/pengguna)
  @Get('plans') plans() { return this.s.plans(); }
  @Post('plans') createPlan(@CurrentUser() u: AuthUser, @Body() d: PlanDto) { return this.s.createPlan(u, d); }
  @Patch('plans/:id') updatePlan(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: PlanPatchDto) { return this.s.updatePlan(u, id, d); }

  @Get('logs') logs(@Query('tenantId') tenantId?: string) { return this.s.logs(tenantId); }

  // pendaftar PIC
  @Get('registrations') registrations(@Query('status') status?: string) { return this.s.registrations(status); }
  @Patch('registrations/:id') updateRegistration(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: RegPatchDto) { return this.s.updateRegistration(u, id, d); }
}
