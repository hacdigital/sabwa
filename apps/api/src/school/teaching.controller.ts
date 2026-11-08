import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min } from 'class-validator';
import { Roles, TenantCtx } from '../common/decorators';
import type { TenantUser } from '../common/types';
import { TeachingService } from './teaching.service';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
class AssignmentDto { @IsUUID() teacherId: string; @IsUUID() classId: string; @IsUUID() subjectId: string; }
class ScheduleDto {
  @IsUUID() assignmentId: string;
  @IsInt() @Min(1) @Max(7) dayOfWeek: number;
  @Matches(HHMM) start: string;
  @Matches(HHMM) end: string;
  @IsOptional() @IsString() @MaxLength(40) room?: string;
}
class SchedulePatchDto {
  @IsOptional() @IsInt() @Min(1) @Max(7) dayOfWeek?: number;
  @IsOptional() @Matches(HHMM) start?: string;
  @IsOptional() @Matches(HHMM) end?: string;
  @IsOptional() @IsString() @MaxLength(40) room?: string;
}
class HomeroomDto { @IsUUID() classId: string; @IsUUID() teacherId: string; }

@Controller()
export class TeachingController {
  constructor(private s: TeachingService) {}

  @Get('assignments') assignments(@TenantCtx() u: TenantUser, @Query('teacherId') teacherId?: string, @Query('classId') classId?: string) { return this.s.assignments(u, { teacherId, classId }); }
  @Roles('ADMIN') @Post('assignments') createAssignment(@TenantCtx() u: TenantUser, @Body() d: AssignmentDto) { return this.s.createAssignment(u, d); }
  @Roles('ADMIN') @Delete('assignments/:id') deleteAssignment(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string) { return this.s.deleteAssignment(u, id); }

  @Get('schedules') schedules(@TenantCtx() u: TenantUser, @Query('teacherId') teacherId?: string, @Query('classId') classId?: string, @Query('day') day?: string) { return this.s.schedules(u, { teacherId, classId, day: day ? Number(day) : undefined }); }
  @Get('schedules/today') today(@TenantCtx() u: TenantUser) { return this.s.today(u); }
  @Roles('ADMIN') @Post('schedules') createSchedule(@TenantCtx() u: TenantUser, @Body() d: ScheduleDto) { return this.s.createSchedule(u, d); }
  @Roles('ADMIN') @Patch('schedules/:id') updateSchedule(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: SchedulePatchDto) { return this.s.updateSchedule(u, id, d); }
  @Roles('ADMIN') @Delete('schedules/:id') deactivateSchedule(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string) { return this.s.deactivateSchedule(u, id); }
  @Roles('ADMIN', 'KEPSEK') @Get('schedules/:id/changes') changes(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string) { return this.s.scheduleChanges(u, id); }

  @Roles('ADMIN', 'KEPSEK') @Get('homerooms') homerooms(@TenantCtx() u: TenantUser) { return this.s.homerooms(u); }
  @Roles('ADMIN', 'KEPSEK') @Get('homerooms/suggestions') suggestions(@TenantCtx() u: TenantUser) { return this.s.homeroomSuggestions(u); }
  @Roles('ADMIN', 'KEPSEK') @Post('homerooms') assign(@TenantCtx() u: TenantUser, @Body() d: HomeroomDto) { return this.s.assignHomeroom(u, d); }
  @Roles('ADMIN', 'KEPSEK') @Post('homerooms/:id/end') end(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string) { return this.s.endHomeroom(u, id); }
}
