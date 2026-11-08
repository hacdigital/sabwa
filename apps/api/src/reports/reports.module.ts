import { Module } from '@nestjs/common';
import { GradesModule } from '../grades/grades.module';
import { ExportService } from './export.service';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Module({ imports: [GradesModule], controllers: [ReportsController], providers: [ReportsService, ExportService] })
export class ReportsModule {}
