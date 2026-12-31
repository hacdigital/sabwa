import assert from 'node:assert/strict';
import { test } from 'node:test';
import ExcelJS from 'exceljs';
import { attendanceReport, gradeReport, type Report, type ReportMeta } from '../src/reports/report';
import { renderPdf } from '../src/reports/report-pdf';
import { renderXlsx } from '../src/reports/report-xlsx';

const meta: ReportMeta = {
  brand: 'Ruang Uji', school: 'SMP Contoh', npsn: '00001234', scope: 'Kelas 8A',
  semester: 'Semester Ganjil 2026/2027', period: '1–30 November 2026', exported: 'Diekspor oleh Admin',
};

async function openSheet(report: Report) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await renderXlsx(report));
  assert.equal(workbook.creator, meta.brand);
  const ws = workbook.worksheets[0];
  assert.equal(ws.views[0].xSplit, 3);
  assert.equal(ws.views[0].ySplit, 7);
  assert.equal(ws.pageSetup.orientation, 'landscape');
  assert.equal(ws.pageSetup.paperSize, 9);
  return ws;
}

test('nilai nol ikut rata-rata, nilai kosong tidak ikut, dan NIS disimpan sebagai teks', async () => {
  const report = gradeReport(meta, ['IPA'], [
    { nis: '000001', name: 'Ani', finals: { IPA: null }, average: null },
    { nis: '000002', name: 'Bima', finals: { IPA: 0 }, average: 0 },
    { nis: '000003', name: '=nama', finals: { IPA: 90 }, average: 90 },
  ]);
  assert.deepEqual(report.totals, { values: [45], summary: 45, last: 1 });
  const ws = await openSheet(report);
  assert.equal(ws.autoFilter, 'A7:F10');
  assert.equal(ws.getCell('B8').value, '000001');
  assert.equal(ws.getCell('C10').value, "'=nama");
  assert.equal(ws.getCell('D8').value, null);
  assert.equal(ws.getCell('D9').value, 0);
  assert.equal(ws.getCell('D10').dataValidation.type, 'decimal');
  assert.equal(ws.getCell('E11').result, 45);
  assert.equal(ws.getCell('F11').result, 1);
  assert.match(ws.getCell('E11').formula, /SUBTOTAL\(101,E8:E10\)/);
});

test('persentase guru berbobot jumlah catatan, termasuk dinas dan mengabaikan guru tanpa catatan', async () => {
  const base = { nip: '199104152018012001', name: 'Dian', hadir: 0, sakit: 0, izin: 0, alpa: 0, dinas: 0 };
  const report = attendanceReport(meta, { type: 'teachers', items: [
    base, { ...base, name: 'Arif', dinas: 1 }, { ...base, name: 'Siti', hadir: 2, alpa: 1 },
  ] });
  assert.equal(report.rows[0].last, null);
  assert.equal(report.totals.last, 0.75);
  const ws = await openSheet(report);
  assert.equal(ws.getCell('B8').value, base.nip);
  assert.equal(ws.getCell('J9').result, 1);
  assert.equal(ws.getCell('J11').result, 0.75);
  assert.equal(ws.getCell('J11').numFmt, '0.0%');
  assert.match(ws.getCell('J11').formula, /D11\+E11/);
});

test('catatan per pelajaran dapat melebihi satu bulan dan terlambat dihitung hadir', async () => {
  const report = attendanceReport(meta, { type: 'lesson', items: [
    { name: 'Ani', nis: '01', className: '8A', hadir: 42, terlambat: 3, sakit: 2, izin: 1, alpa: 2 },
  ] });
  const ws = await openSheet(report);
  assert.equal(ws.getCell('J8').result, 50);
  assert.equal(ws.getCell('K8').result, 0.9);
  assert.equal(ws.getCell('E8').dataValidation.operator, 'greaterThanOrEqual');
  assert.equal(ws.getCell('J2').value, 'PER PELAJARAN');
});

test('ekspor kelas tanpa mapel atau siswa tetap menghasilkan dokumen yang bisa dibuka', async () => {
  const report = gradeReport(meta, [], []);
  const ws = await openSheet(report);
  assert.match(ws.getCell('A8').text, /Tidak ada data/);
  assert.equal(ws.getCell('A5').value, 0);
  const pdf = await renderPdf(report, true);
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
});

test('kolom melewati Z tetap tercakup dan PDF A4 lanskap dipaginasi ke dua arah', async () => {
  const subjects = Array.from({ length: 24 }, (_, i) => 'Mapel ' + (i + 1));
  const students = Array.from({ length: 35 }, (_, i) => ({
    name: 'Siswa ' + i, nis: String(i), finals: { 'Mapel 1': 80 }, average: 80,
  }));
  const report = gradeReport(meta, subjects, students);
  const ws = await openSheet(report);
  assert.equal(ws.autoFilter, 'A7:AC42');
  assert.match(ws.getCell('AB8').formula, /AVERAGE\(D8:AA8\)/);
  assert.equal(ws.getCell('AC43').result, 23 * 35);
  const pdf = (await renderPdf(report, false)).toString('latin1');
  assert.equal(pdf.match(/\/MediaBox \[0 0 841\.89 595\.28\]/g)?.length, 6);
});

test('catatan terlambat guru ikut total tanpa menggeser alpa atau menambah pembilang', async () => {
  const report = attendanceReport(meta, { type: 'teachers', items: [
    { name: 'Dewi', nip: null, hadir: 18, dinas: 1, terlambat: 1, sakit: 0, izin: 0, alpa: 1 },
  ] });
  const ws = await openSheet(report);
  assert.equal(ws.getCell('F7').text, 'Terlambat');
  assert.equal(ws.getCell('G5').result, 1);
  assert.equal(ws.getCell('J8').result, 21);
  assert.equal(ws.getCell('K8').result, 19 / 21);
  assert.match(ws.getCell('K8').formula, /D8\+E8/);
});
