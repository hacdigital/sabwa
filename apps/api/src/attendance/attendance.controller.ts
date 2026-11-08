import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsEnum, IsOptional, IsString, IsUUID, Matches, MaxLength, ValidateNested } from 'class-validator';
import { Roles, TenantCtx } from '../common/decorators';
import type { TenantUser } from '../common/types';
import { AttendanceService } from './attendance.service';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const STATUS = ['HADIR', 'SAKIT', 'IZIN', 'ALPA', 'TERLAMBAT'];
class RecordDto { @IsUUID() studentId: string; @IsEnum(STATUS) status: any; @IsOptional() @IsString() @MaxLength(300) note?: string; }
class LessonDto {
  @Matches(DATE) date: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(200) @ValidateNested({ each: true }) @Type(() => RecordDto) records: RecordDto[];
  @IsOptional() @IsString() @MaxLength(300) reason?: string;
}
class DailyDto extends LessonDto { @IsUUID() classId: string; }
class TeacherRecordDto { @IsUUID() teacherId: string; @IsEnum([...STATUS, 'DINAS']) status: any; @IsOptional() @IsString() @MaxLength(300) note?: string; }
class TeachersDto {
  @Matches(DATE) date: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(500) @ValidateNested({ each: true }) @Type(() => TeacherRecordDto) records: TeacherRecordDto[];
  @IsOptional() @IsString() @MaxLength(300) reason?: string;
}

@Controller('attendance')
export class AttendanceController {
  constructor(private s: AttendanceService) {}

  @Get('lesson/:scheduleId') getLesson(@TenantCtx() u: TenantUser, @Param('scheduleId', ParseUUIDPipe) id: string, @Query('date') date?: string) { return this.s.getLesson(u, id, date); }
  @Roles('GURU', 'ADMIN') @Post('lesson/:scheduleId') saveLesson(@TenantCtx() u: TenantUser, @Param('scheduleId', ParseUUIDPipe) id: string, @Body() d: LessonDto) { return this.s.saveLesson(u, id, d); }

  @Roles('GURU', 'ADMIN', 'KEPSEK') @Get('daily') getDaily(@TenantCtx() u: TenantUser, @Query('classId', ParseUUIDPipe) classId: string, @Query('date') date?: string) { return this.s.getDaily(u, classId, date); }
  @Roles('GURU', 'ADMIN') @Post('daily') saveDaily(@TenantCtx() u: TenantUser, @Body() d: DailyDto) { return this.s.saveDaily(u, d); }

  @Roles('ADMIN', 'KEPSEK') @Get('teachers') getTeachers(@TenantCtx() u: TenantUser, @Query('date') date?: string) { return this.s.getTeachers(u, date); }
  @Roles('ADMIN') @Post('teachers') saveTeachers(@TenantCtx() u: TenantUser, @Body() d: TeachersDto) { return this.s.saveTeachers(u, d); }

  @Roles('ADMIN', 'KEPSEK') @Get('revisions') revisions(@TenantCtx() u: TenantUser, @Query('kind') kind: 'LESSON' | 'DAILY' | 'TEACHER', @Query('recordId', ParseUUIDPipe) recordId: string) { return this.s.revisions(u, kind, recordId); }
}
