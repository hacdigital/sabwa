import { Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { safeCell } from '../common/lib/csv';

export interface Column { key: string; header: string; width?: number }
export interface ReportMeta { title: string; school: string; period: string; timezone: string; generatedBy: string }

@Injectable()
export class ExportService {
  async toXlsx(meta: ReportMeta, columns: Column[], rows: Record<string, unknown>[]): Promise<Buffer> {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'SABWA';
    const ws = wb.addWorksheet(meta.title.slice(0, 30));
    ws.addRow([meta.school]).font = { bold: true, size: 14 };
    ws.addRow([meta.title]).font = { bold: true };
    ws.addRow([`Periode: ${meta.period}`]);
    ws.addRow([`Zona waktu: ${meta.timezone} · Dibuat oleh ${safeCell(meta.generatedBy)} pada ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`]);
    ws.addRow([]);
    const head = ws.addRow(columns.map((c) => c.header));
    head.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    head.eachCell((cell) => { cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0A4F55' } }; });
    rows.forEach((r) => ws.addRow(columns.map((c) => safeCell(r[c.key]))));
    columns.forEach((c, i) => { ws.getColumn(i + 1).width = c.width ?? 16; });
    if (rows.length === 0) ws.addRow(['Tidak ada data pada periode ini']);
    return Buffer.from(await wb.xlsx.writeBuffer());
  }

  toPdf(meta: ReportMeta, columns: Column[], rows: Record<string, unknown>[]): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 36, bufferPages: true });
      const chunks: Buffer[] = [];
      doc.on('data', (c) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.fontSize(15).font('Helvetica-Bold').text(meta.school);
      doc.fontSize(12).text(meta.title);
      doc.fontSize(9).font('Helvetica').text(`Periode: ${meta.period} · Zona waktu: ${meta.timezone} · Dibuat oleh ${meta.generatedBy}`);
      doc.moveDown(0.8);

      const usable = doc.page.width - 72;
      const weights = columns.map((c) => c.width ?? 16);
      const total = weights.reduce((a, b) => a + b, 0);
      const w = weights.map((x) => (x / total) * usable);
      const drawRow = (cells: string[], bold = false, fill?: string) => {
        const y = doc.y;
        const h = Math.max(16, ...cells.map((t, i) => doc.heightOfString(t, { width: w[i] - 6 }) + 6));
        if (y + h > doc.page.height - 50) { doc.addPage(); return drawRow(cells, bold, fill); }
        if (fill) doc.rect(36, y, usable, h).fill(fill).fillColor('black');
        let x = 36;
        doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5).fillColor(fill ? 'white' : 'black');
        cells.forEach((t, i) => { doc.text(t, x + 3, y + 3, { width: w[i] - 6 }); x += w[i]; });
        doc.fillColor('black');
        doc.y = y + h;
        doc.moveTo(36, doc.y).lineTo(36 + usable, doc.y).strokeColor('#D5E0DE').lineWidth(0.5).stroke();
      };
      drawRow(columns.map((c) => c.header), true, '#0A4F55');
      if (rows.length === 0) drawRow(['Tidak ada data pada periode ini', ...columns.slice(1).map(() => '')]);
      rows.forEach((r) => drawRow(columns.map((c) => String(r[c.key] ?? ''))));

      const range = doc.bufferedPageRange();
      for (let i = 0; i < range.count; i++) {
        doc.switchToPage(range.start + i);
        doc.fontSize(8).fillColor('#52686B').text(`Halaman ${i + 1} dari ${range.count}`, 36, doc.page.height - 30, { width: usable, align: 'right' });
      }
      doc.end();
    });
  }
}
