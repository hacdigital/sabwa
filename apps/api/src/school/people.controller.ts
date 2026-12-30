import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsEmail, IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { Roles, TenantCtx } from '../common/decorators';
import type { TenantUser } from '../common/types';
import { PeopleService } from './people.service';

class TeacherDto {
  @IsString() @MinLength(2) @MaxLength(120) fullName: string;
  @IsEmail() @MaxLength(200) email: string;
  @IsOptional() @IsString() @MaxLength(30) nip?: string;
  @IsOptional() @IsString() @MaxLength(30) phone?: string;
}
class TeacherPatchDto {
  @IsOptional() @IsString() @MaxLength(120) fullName?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() @MaxLength(30) nip?: string;
  @IsOptional() @IsString() @MaxLength(30) phone?: string;
}
class KepsekDto { @IsString() @MinLength(2) @MaxLength(120) fullName: string; @IsEmail() @MaxLength(200) email: string; }
class ImportDto { @IsString() @MaxLength(2_000_000) csv: string; }
export class ContactDto {
  @IsString() @MinLength(2) @MaxLength(120) name: string;
  @IsOptional() @IsString() @MaxLength(40) relation?: string;
  @IsString() @MaxLength(30) phone: string;
  @IsOptional() @IsBoolean() isPrimary?: boolean;
}
export class ContactPatchDto {
  @IsOptional() @IsString() @MaxLength(120) name?: string;
  @IsOptional() @IsString() @MaxLength(40) relation?: string;
  @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @IsOptional() @IsBoolean() isPrimary?: boolean;
}
export class VerifyDto { @IsBoolean() verified: boolean; @IsBoolean() waConsent: boolean; }
export class StudentDto {
  @IsString() @MinLength(2) @MaxLength(150) fullName: string;
  @IsOptional() @IsString() @MaxLength(30) nis?: string;
  @IsOptional() @IsString() @MaxLength(30) nisn?: string;
  @IsOptional() @IsEnum(['L', 'P']) gender?: 'L' | 'P';
  @IsOptional() @IsInt() @Min(1990) @Max(2100) entryYear?: number;
  @IsOptional() @IsUUID() classId?: string;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => ContactDto) contacts?: ContactDto[];
}
export class StudentPatchDto {
  @IsOptional() @IsString() @MaxLength(150) fullName?: string;
  @IsOptional() @IsString() @MaxLength(30) nis?: string;
  @IsOptional() @IsString() @MaxLength(30) nisn?: string;
  @IsOptional() @IsEnum(['L', 'P']) gender?: 'L' | 'P';
  @IsOptional() @IsInt() entryYear?: number;
  @IsOptional() @IsEnum(['AKTIF', 'LULUS', 'PINDAH', 'NONAKTIF']) status?: 'AKTIF' | 'LULUS' | 'PINDAH' | 'NONAKTIF';
}
export class MoveDto { @IsUUID() classId: string; }

@Controller()
export class PeopleController {
  constructor(private s: PeopleService) {}

  // Guru
  @Roles('ADMIN', 'KEPSEK') @Get('teachers')
  teachers(@TenantCtx() u: TenantUser, @Query('q') q?: string, @Query('inactive') inactive?: string) { return this.s.teachers(u, q, inactive === 'true'); }
  @Roles('ADMIN') @Post('teachers') createTeacher(@TenantCtx() u: TenantUser, @Body() d: TeacherDto) { return this.s.createTeacher(u, d); }
  @Roles('ADMIN') @Post('teachers/import') importTeachers(@TenantCtx() u: TenantUser, @Body() d: ImportDto) { return this.s.importTeachers(u, d.csv); }
  @Roles('ADMIN') @Patch('teachers/:id') updateTeacher(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: TeacherPatchDto) { return this.s.updateTeacher(u, id, d); }

  // Akun (guru & kepala sekolah)
  @Roles('ADMIN') @Post('users/:id/deactivate') deactivate(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string) { return this.s.setUserActive(u, id, false); }
  @Roles('ADMIN') @Post('users/:id/activate') activate(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string) { return this.s.setUserActive(u, id, true); }
  @Roles('ADMIN') @Post('users/:id/reset-password') reset(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string) { return this.s.resetPassword(u, id); }
  @Roles('ADMIN') @Get('kepsek') kepsek(@TenantCtx() u: TenantUser) { return this.s.kepsekList(u); }
  @Roles('ADMIN') @Post('kepsek') createKepsek(@TenantCtx() u: TenantUser, @Body() d: KepsekDto) { return this.s.createKepsek(u, d); }

  // Siswa
  @Roles('ADMIN', 'KEPSEK') @Get('students')
  students(@TenantCtx() u: TenantUser, @Query('q') q?: string, @Query('classId') classId?: string, @Query('status') status?: string, @Query('page') page?: string, @Query('pageSize') pageSize?: string,
    @Query('sort') sort?: string, @Query('direction') direction?: string) {
    return this.s.students(u, { q, classId, status, page: page ? Number(page) : undefined, pageSize: pageSize ? Number(pageSize) : undefined, sort, direction });
  }
  @Get('classes/:id/students') classStudents(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string) { return this.s.classStudents(u, id); }
  @Roles('ADMIN') @Post('students') createStudent(@TenantCtx() u: TenantUser, @Body() d: StudentDto) { return this.s.createStudent(u, d); }
  @Roles('ADMIN') @Post('students/import') importStudents(@TenantCtx() u: TenantUser, @Body() d: ImportDto) { return this.s.importStudents(u, d.csv); }
  @Roles('ADMIN') @Patch('students/:id') updateStudent(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: StudentPatchDto) { return this.s.updateStudent(u, id, d); }
  @Roles('ADMIN') @Delete('students/:id') archive(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string) { return this.s.archiveStudent(u, id); }
  @Roles('ADMIN') @Post('students/:id/class') move(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: MoveDto) { return this.s.moveStudent(u, id, d.classId); }

  // Orang tua / wali
  @Roles('ADMIN') @Post('students/:id/contacts') addContact(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: ContactDto) { return this.s.addContact(u, id, d); }
  @Roles('ADMIN') @Patch('contacts/:id') updateContact(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: ContactPatchDto) { return this.s.updateContact(u, id, d); }
  @Roles('ADMIN') @Post('contacts/:id/verify') verify(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: VerifyDto) { return this.s.verifyContact(u, id, d); }
  @Roles('ADMIN') @Delete('contacts/:id') removeContact(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string) { return this.s.removeContact(u, id); }
}
