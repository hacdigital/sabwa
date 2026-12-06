import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { Roles, TenantCtx } from '../common/decorators';
import type { TenantUser } from '../common/types';
import { AcademicService } from './academic.service';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
class YearDto { @IsString() @MinLength(3) @MaxLength(30) name: string; @Matches(DATE) startDate: string; @Matches(DATE) endDate: string; }
class SemesterDto extends YearDto { @IsUUID() academicYearId: string; }
class ClassDto { @IsString() @MinLength(1) @MaxLength(30) name: string; @IsInt() @Min(1) @Max(13) gradeLevel: number; @IsOptional() @IsUUID() academicYearId?: string; }
class ClassPatchDto { @IsOptional() @IsString() @MaxLength(30) name?: string; @IsOptional() @IsInt() @Min(1) @Max(13) gradeLevel?: number; }
class SubjectDto { @IsString() @MinLength(2) @MaxLength(20) code: string; @IsString() @MinLength(2) @MaxLength(100) name: string; }
class SubjectPatchDto { @IsOptional() @IsString() @MaxLength(20) code?: string; @IsOptional() @IsString() @MaxLength(100) name?: string; }
class RangeDto { @Matches(DATE) from: string; @Matches(DATE) to: string; @IsString() @MinLength(2) @MaxLength(120) name: string; }
class YearOnlyDto { @IsInt() @Min(2020) @Max(2100) year: number; }
class CalendarDto { @Matches(DATE) date: string; @IsString() @MaxLength(120) name: string; @IsOptional() @IsBoolean() isHoliday?: boolean; }

@Controller('academic')
export class AcademicController {
  constructor(private s: AcademicService) {}

  @Get('years') years(@TenantCtx() u: TenantUser) { return this.s.years(u); }
  @Roles('ADMIN') @Post('years') createYear(@TenantCtx() u: TenantUser, @Body() d: YearDto) { return this.s.createYear(u, d); }
  @Roles('ADMIN') @Post('years/:id/activate') activateYear(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string) { return this.s.activateYear(u, id); }

  @Get('semesters') semesters(@TenantCtx() u: TenantUser, @Query('yearId') yearId?: string) { return this.s.semesters(u, yearId); }
  @Roles('ADMIN') @Post('semesters') createSemester(@TenantCtx() u: TenantUser, @Body() d: SemesterDto) { return this.s.createSemester(u, d); }
  @Roles('ADMIN') @Post('semesters/:id/activate') activateSemester(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string) { return this.s.activateSemester(u, id); }

  @Get('classes') classes(@TenantCtx() u: TenantUser, @Query('yearId') yearId?: string) { return this.s.classes(u, yearId); }
  @Roles('ADMIN') @Post('classes') createClass(@TenantCtx() u: TenantUser, @Body() d: ClassDto) { return this.s.createClass(u, d); }
  @Roles('ADMIN') @Patch('classes/:id') updateClass(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: ClassPatchDto) { return this.s.updateClass(u, id, d); }
  @Roles('ADMIN') @Delete('classes/:id') deleteClass(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string) { return this.s.deleteClass(u, id); }

  @Get('subjects') subjects(@TenantCtx() u: TenantUser) { return this.s.subjects(u); }
  @Roles('ADMIN') @Post('subjects') createSubject(@TenantCtx() u: TenantUser, @Body() d: SubjectDto) { return this.s.createSubject(u, d); }
  @Roles('ADMIN') @Patch('subjects/:id') updateSubject(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: SubjectPatchDto) { return this.s.updateSubject(u, id, d); }
  @Roles('ADMIN') @Delete('subjects/:id') deleteSubject(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string) { return this.s.deleteSubject(u, id); }

  @Get('calendar') calendar(@TenantCtx() u: TenantUser, @Query('from') from?: string, @Query('to') to?: string) { return this.s.calendar(u, from, to); }
  @Roles('ADMIN') @Post('calendar') addCalendar(@TenantCtx() u: TenantUser, @Body() d: CalendarDto) { return this.s.addCalendar(u, d); }
  @Roles('ADMIN') @Post('calendar/national') addNational(@TenantCtx() u: TenantUser, @Body() d: YearOnlyDto) { return this.s.addNationalFixed(u, d.year); }
  @Roles('ADMIN') @Post('calendar/range') addRange(@TenantCtx() u: TenantUser, @Body() d: RangeDto) { return this.s.addCalendarRange(u, d); }
  @Roles('ADMIN') @Delete('calendar/:id') removeCalendar(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string) { return this.s.removeCalendar(u, id); }
}
