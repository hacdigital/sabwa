import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { IsEnum, IsString, MaxLength, MinLength } from 'class-validator';
import { Roles, TenantCtx } from '../common/decorators';
import type { TenantUser } from '../common/types';
import { NotificationsService } from './notifications.service';

class TemplateDto { @IsEnum(['DAILY_ABSENCE', 'LESSON_ABSENCE', 'DIGEST_ABSENCE']) type: 'DAILY_ABSENCE' | 'LESSON_ABSENCE' | 'DIGEST_ABSENCE'; @IsString() @MinLength(20) @MaxLength(1000) body: string; }
class TestDto { @IsString() @MaxLength(30) phone: string; }

@Controller('notifications')
export class NotificationsController {
  constructor(private s: NotificationsService) {}

  @Roles('ADMIN', 'KEPSEK') @Get()
  list(@TenantCtx() u: TenantUser, @Query('status') status?: string, @Query('from') from?: string, @Query('to') to?: string, @Query('studentId') studentId?: string, @Query('followup') followup?: string, @Query('page') page?: string,
    @Query('sort') sort?: string, @Query('direction') direction?: string) {
    return this.s.list(u, { status, from, to, studentId, followup: followup === 'true', page: page ? Number(page) : undefined, sort, direction });
  }
  @Roles('ADMIN', 'KEPSEK') @Get('summary') summary(@TenantCtx() u: TenantUser, @Query('from') from?: string, @Query('to') to?: string) { return this.s.summary(u, from, to); }
  @Roles('ADMIN') @Get('templates') templates(@TenantCtx() u: TenantUser) { return this.s.templates(u); }
  @Roles('ADMIN') @Put('templates') save(@TenantCtx() u: TenantUser, @Body() d: TemplateDto) { return this.s.saveTemplate(u, d.type, d.body); }
  @Roles('ADMIN') @Post('test') test(@TenantCtx() u: TenantUser, @Body() d: TestDto) { return this.s.test(u, d.phone); }
  @Roles('ADMIN') @Post(':id/retry') retry(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string) { return this.s.retry(u, id); }
  @Roles('ADMIN') @Post(':id/cancel') cancel(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string) { return this.s.cancel(u, id); }
  @Roles('ADMIN') @Post(':id/followup-done') followup(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string) { return this.s.resolveFollowup(u, id); }
}
