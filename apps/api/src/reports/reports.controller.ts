import { BadRequestException, Controller, Get, ParseUUIDPipe, Query, Res, StreamableFile } from '@nestjs/common';
import type { Response } from 'express';
import { Roles, TenantCtx } from '../common/decorators';
import type { TenantUser } from '../common/types';
import { ExportService } from './export.service';
import { attendanceReport, gradeReport, type Report } from './report';
import { ReportsService } from './reports.service';

type Fmt = 'json' | 'xlsx' | 'pdf' | 'print';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

@Controller('reports')
export class ReportsController {
  constructor(private s: ReportsService, private x: ExportService) {}

  @Get('dashboard') dashboard(@TenantCtx() u: TenantUser) { return this.s.dashboard(u); }

  private async out(res: Response, fmt: Exclude<Fmt, 'json'>, report: Report, filename: string) {
    if (!['pdf', 'print', 'xlsx'].includes(fmt)) throw new BadRequestException('Format laporan tidak dikenal');
    const excel = fmt === 'xlsx';
    const print = fmt === 'print';
    const buf = excel ? await this.x.toXlsx(report) : await this.x.toPdf(report, print);
    res.set({
      'Content-Type': excel ? XLSX : 'application/pdf',
      'Content-Disposition': `${print ? 'inline' : 'attachment'}; filename="${filename}${print ? '-cetak' : ''}.${excel ? 'xlsx' : 'pdf'}"`,
      'Cache-Control': 'no-store',
    });
    return new StreamableFile(buf);
  }

  @Roles('ADMIN', 'KEPSEK', 'GURU')
  @Get('attendance/students')
  async students(
    @TenantCtx() u: TenantUser, @Res({ passthrough: true }) res: Response,
    @Query('type') type?: 'daily' | 'lesson', @Query('from') from?: string, @Query('to') to?: string, @Query('classId') classId?: string,
    @Query('studentId') studentId?: string, @Query('subjectId') subjectId?: string, @Query('format') format: Fmt = 'json',
  ) {
    const data = await this.s.studentAttendance(u, { type, from, to, classId, studentId, subjectId });
    if (format === 'json') return data;
    const scope = studentId ? 'Per siswa' : u.role === 'GURU' ? 'Kelas yang diampu' : 'Semua kelas';
    const meta = await this.s.meta(u, data.period, scope, classId);
    return this.out(res, format, attendanceReport(meta, data), `absensi-siswa-${data.period.from}_${data.period.to}`);
  }

  @Roles('ADMIN', 'KEPSEK')
  @Get('attendance/teachers')
  async teachers(
    @TenantCtx() u: TenantUser, @Res({ passthrough: true }) res: Response,
    @Query('from') from?: string, @Query('to') to?: string, @Query('teacherId') teacherId?: string, @Query('status') status?: string, @Query('format') format: Fmt = 'json',
  ) {
    const data = await this.s.teacherAttendance(u, { from, to, teacherId, status });
    if (format === 'json') return data;
    const scope = [teacherId ? 'Per guru' : 'Semua guru', status].filter(Boolean).join(' / ');
    const meta = await this.s.meta(u, data.period, scope);
    return this.out(res, format, attendanceReport(meta, { type: 'teachers', items: data.items }), `absensi-guru-${data.period.from}_${data.period.to}`);
  }

  @Roles('ADMIN', 'KEPSEK', 'GURU')
  @Get('grades')
  async grades(@TenantCtx() u: TenantUser, @Res({ passthrough: true }) res: Response, @Query('classId', ParseUUIDPipe) classId: string, @Query('subjectId') subjectId?: string, @Query('format') format: Fmt = 'json') {
    const { semesterId, ...data } = await this.s.gradeRecap(u, { classId, subjectId });
    if (format === 'json') return data;
    const meta = await this.s.meta(u, { semesterId }, 'Per kelas', classId);
    const report = gradeReport(meta, data.subjects, data.items);
    return this.out(res, format, report, `rekap-nilai-${new Date().toISOString().slice(0, 10)}`);
  }
}
