import { Controller, Get, ParseUUIDPipe, Query, Res, StreamableFile } from '@nestjs/common';
import type { Response } from 'express';
import { Roles, TenantCtx } from '../common/decorators';
import { formatDateId } from '../common/lib/time';
import type { TenantUser } from '../common/types';
import { Column, ExportService } from './export.service';
import { ReportsService } from './reports.service';

type Fmt = 'json' | 'xlsx' | 'pdf';
const MIME = { xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pdf: 'application/pdf' } as const;

@Controller('reports')
export class ReportsController {
  constructor(private s: ReportsService, private x: ExportService) {}

  @Get('dashboard') dashboard(@TenantCtx() u: TenantUser) { return this.s.dashboard(u); }

  private async out(res: Response, fmt: Fmt, u: TenantUser, title: string, from: string, to: string, cols: Column[], rows: Record<string, unknown>[], filename: string) {
    const meta = await this.s.meta(u, title, from, to);
    const buf = fmt === 'xlsx' ? await this.x.toXlsx(meta, cols, rows) : await this.x.toPdf(meta, cols, rows);
    res.set({ 'Content-Type': MIME[fmt as 'xlsx' | 'pdf'], 'Content-Disposition': `attachment; filename="${filename}.${fmt}"`, 'Cache-Control': 'no-store' });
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
    const cols: Column[] = [
      { key: 'name', header: 'Nama', width: 28 }, { key: 'nis', header: 'NIS', width: 12 }, { key: 'className', header: 'Kelas', width: 10 },
      { key: 'hadir', header: 'Hadir', width: 8 }, { key: 'terlambat', header: 'Terlambat', width: 10 }, { key: 'sakit', header: 'Sakit', width: 8 },
      { key: 'izin', header: 'Izin', width: 8 }, { key: 'alpa', header: 'Alpa', width: 8 }, { key: 'total', header: 'Total', width: 8 }, { key: 'percent', header: '% Hadir', width: 10 },
    ];
    return this.out(res, format, u, `Rekap Absensi Siswa (${data.type === 'daily' ? 'Harian' : 'Mata Pelajaran'})`, data.period.from, data.period.to, cols, data.items, `absensi-siswa-${data.period.from}_${data.period.to}`);
  }

  @Roles('ADMIN', 'KEPSEK')
  @Get('attendance/teachers')
  async teachers(
    @TenantCtx() u: TenantUser, @Res({ passthrough: true }) res: Response,
    @Query('from') from?: string, @Query('to') to?: string, @Query('teacherId') teacherId?: string, @Query('status') status?: string, @Query('format') format: Fmt = 'json',
  ) {
    const data = await this.s.teacherAttendance(u, { from, to, teacherId, status });
    if (format === 'json') return data;
    const cols: Column[] = [
      { key: 'name', header: 'Nama Guru', width: 30 }, { key: 'nip', header: 'NIP', width: 16 }, { key: 'hadir', header: 'Hadir', width: 8 }, { key: 'sakit', header: 'Sakit', width: 8 },
      { key: 'izin', header: 'Izin', width: 8 }, { key: 'alpa', header: 'Alpa', width: 8 }, { key: 'dinas', header: 'Dinas', width: 8 }, { key: 'total', header: 'Tercatat', width: 10 }, { key: 'percent', header: '% Hadir', width: 10 },
    ];
    return this.out(res, format, u, 'Rekap Kehadiran Guru', data.period.from, data.period.to, cols, data.items, `absensi-guru-${data.period.from}_${data.period.to}`);
  }

  @Roles('ADMIN', 'KEPSEK', 'GURU')
  @Get('grades')
  async grades(@TenantCtx() u: TenantUser, @Res({ passthrough: true }) res: Response, @Query('classId', ParseUUIDPipe) classId: string, @Query('subjectId') subjectId?: string, @Query('format') format: Fmt = 'json') {
    const data = await this.s.gradeRecap(u, { classId, subjectId });
    if (format === 'json') return data;
    const cols: Column[] = [{ key: 'name', header: 'Nama', width: 28 }, { key: 'nis', header: 'NIS', width: 12 },
      ...data.subjects.map((sub) => ({ key: `m_${sub}`, header: sub, width: 12 })), { key: 'average', header: 'Rata-rata', width: 10 }];
    const rows = data.items.map((i) => ({ name: i.name, nis: i.nis, average: i.average, ...Object.fromEntries(data.subjects.map((sub) => [`m_${sub}`, i.finals[sub]])) }));
    const today = new Date().toISOString().slice(0, 10);
    return this.out(res, format, u, `Rekap Nilai Akhir (${data.semester})`, today, today, cols, rows, `rekap-nilai-${today}`);
  }
}
