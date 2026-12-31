import { Injectable } from '@nestjs/common';
import type { Report } from './report';
import { renderPdf } from './report-pdf';
import { renderXlsx } from './report-xlsx';

@Injectable()
export class ExportService {
  toXlsx(report: Report) { return renderXlsx(report); }
  toPdf(report: Report, monochrome = false) { return renderPdf(report, monochrome); }
}
