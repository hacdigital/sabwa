import ExcelJS from 'exceljs';
import { safeCell } from '../common/lib/csv';
import type { Report, Score } from './report';

const ink = '142F39', amber = '89500A', strong = '075951';
const score = '0.00', pct = '0.0%', int = '0';
const color = (rgb: string) => ({ argb: 'FF' + rgb });
const border = (rgb: string, style: ExcelJS.BorderStyle = 'thin') => ({ style, color: color(rgb) });
const formula = (expr: string, result: Score) => ({ formula: expr, result: result ?? '' });

type Style = {
  fg?: string; bg?: string; size?: number; bold?: boolean; align?: 'left' | 'right' | 'center';
  indent?: number; wrap?: boolean; num?: string; edges?: Partial<ExcelJS.Borders>;
};

function style(cell: ExcelJS.Cell, opt: Style) {
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: color(opt.bg ?? 'FFFFFF') };
  cell.font = { name: 'Calibri', size: opt.size ?? 11, color: color(opt.fg ?? ink), bold: opt.bold };
  cell.alignment = {
    horizontal: opt.align ?? 'left', vertical: 'middle', indent: opt.indent,
    wrapText: opt.wrap, shrinkToFit: !opt.wrap,
  };
  if (opt.edges) cell.border = opt.edges;
  if (opt.num) cell.numFmt = opt.num;
}

function layout(report: Report) {
  if (report.kind === 'teachers') {
    const late = report.totals.values.length === 6;
    return {
      tab: 'DB941D', ends: late ? [3, 6, 9, 11] : [3, 5, 8, 10],
      widths: [7.5, 24, 37, 15, 15, ...(late ? [16] : []), 14, 14, 14, 16, 23],
    };
  }
  if (report.kind !== 'grades') return {
    tab: '2A84A3', ends: [3, 6, 9, 11], widths: [7.5, 16, 36, 12, 14, 16, 13, 13, 13, 16, 23],
  };
  const n = report.totals.values.length;
  const subjects = report.labels.slice(3, -2);
  const widths = subjects.map((s) => Math.min(30, Math.max(10, ...s.split(/\s+/).map((w) => w.length + 4.5))));
  const size = n + 5;
  // Jaga empat ringkasan dan identitas sekolah tetap muat untuk satu mapel atau kelas kosong.
  if (n < 3) return {
    tab: '087D79', ends: n ? [3, 4, size - 1, size] : [2, 3, 4, 5],
    widths: [8, 18, 36, ...subjects.map(() => n === 1 ? 46 : 27), n ? 27 : 46, 25],
  };
  const remaining = size - 3;
  return {
    tab: '087D79', ends: [3, 3 + Math.round(remaining / 3), 3 + Math.round(2 * remaining / 3), size],
    widths: [7.5, 16, 35, ...widths.map((v) => Math.max(v, Math.ceil(53 / n))), 14, 13],
  };
}

function printSettings(brand: string, sheet: string, rows: string, cols: string, pagesWide = 1): Partial<ExcelJS.AddWorksheetOptions> {
  return {
    pageSetup: {
      paperSize: 9, orientation: 'landscape', horizontalCentered: true, fitToPage: true,
      fitToWidth: pagesWide, fitToHeight: 0, scale: undefined,
      horizontalDpi: undefined, verticalDpi: undefined, printTitlesRow: rows, printTitlesColumn: cols,
      margins: { left: 25 / 25.4, right: 0.35, top: 0.35, bottom: 0.45, header: 0.15, footer: 0.2 },
    },
    headerFooter: { oddFooter: `&L&"Calibri,Regular"&9${brand.replaceAll('&', '&&')}   /   ${sheet}&R&"Calibri,Regular"&9Halaman &P dari &N` },
  };
}

/** Arsip super admin mempertahankan nama, urutan, dan tipe kolom sumber. */
export function archiveTable(wb: ExcelJS.Workbook, name: string, cols: [string, number][], rows: unknown[][]) {
  const ws = wb.addWorksheet(name, {
    properties: { defaultRowHeight: 20, tabColor: color('087D79') },
    views: [{ state: 'frozen', xSplit: 1, ySplit: 1, showGridLines: false }],
    ...printSettings(wb.creator, name, '1:1', 'A:A'),
  });
  ws.columns = cols.map(([header, width]) => ({ header, width: Math.max(width, header.length + 5) }));
  ws.getRow(1).height = 30;
  ws.getRow(1).eachCell((c, j) => style(c, {
    bold: true, fg: 'FFFFFF', bg: j === 1 ? '16525A' : '08716E', indent: 1, wrap: true, size: 10.5,
  }));
  rows.forEach((r) => ws.addRow(r.map((v) => typeof v === 'string' ? safeCell(v) : v)));
  const last = ws.getColumn(cols.length).letter + ws.rowCount;
  ws.autoFilter = 'A1:' + last;
  // Satu aturan warna selang-seling agar ekspor besar tidak perlu membuat gaya untuk setiap sel.
  if (rows.length) ws.addConditionalFormatting({ ref: 'A2:' + last, rules: [{
    type: 'expression', priority: 1, formulae: ['MOD(ROW(),2)=1'],
    style: { fill: { type: 'pattern', pattern: 'solid', bgColor: color('F2F7F8'), fgColor: color('F2F7F8') } },
  }] });
}

export function archiveSummary(wb: ExcelJS.Workbook) {
  const ws = wb.addWorksheet('Ringkasan', {
    properties: { defaultRowHeight: 21, tabColor: color('DB941D') },
    views: [{ state: 'frozen', ySplit: 1, showGridLines: false }],
    ...printSettings(wb.creator, 'Ringkasan', '1:1', 'A:A'),
  });
  ws.columns = [{ width: 45 }, { width: 80 }];
  const title = ws.addRow(['Laporan lengkap sekolah', safeCell(wb.creator)]);
  title.height = 35;
  style(title.getCell(1), { bg: '083C42', fg: 'FFFFFF', bold: true, size: 16, indent: 1 });
  style(title.getCell(2), { bg: '083C42', fg: 'FFCB68', bold: true, size: 15, align: 'right', indent: 1 });
  return {
    section(label: string) {
      ws.addRow([]).height = 7;
      const row = ws.addRow([label]);
      ws.mergeCells(row.number, 1, row.number, 2);
      row.height = 26;
      style(row.getCell(1), { bg: '08716E', fg: 'FFFFFF', bold: true, indent: 1 });
    },
    entry(label: string, value: unknown) {
      const row = ws.addRow([safeCell(label), safeCell(value)]);
      const bg = row.number % 2 ? 'F2F7F8' : 'FFFFFF';
      style(row.getCell(1), { fg: '16525A', bold: true, bg, indent: 1 });
      style(row.getCell(2), { bg, wrap: true, indent: 1 });
      row.height = Math.min(400, Math.max(21, 16 * Math.ceil(String(value).length / 69) + 5));
    },
  };
}

export async function renderXlsx(report: Report): Promise<Buffer> {
  const { meta, title, labels, rows, totals, sheet } = report;
  const wb = new ExcelJS.Workbook();
  wb.creator = meta.brand;
  wb.title = `${title} · ${meta.school}`;
  wb.subject = `${meta.scope} · ${meta.period}`;
  wb.calcProperties.fullCalcOnLoad = true;
  const grade = report.kind === 'grades', staff = report.kind === 'teachers';
  const { tab, ends, widths } = layout(report);
  const ws = wb.addWorksheet(sheet, {
    properties: { defaultRowHeight: 20, tabColor: color(tab) },
    views: [{ state: 'frozen', xSplit: 3, ySplit: 7, topLeftCell: 'D8', activeCell: 'D8', showGridLines: false, zoomScale: grade ? 85 : 95 }],
    ...printSettings(meta.brand, sheet, '1:7', 'A:C', Math.ceil(labels.length / 16)),
  });
  widths.forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  const first = 8, last = first + rows.length - 1, foot = last + 1;
  const m = labels.length, start = grade || staff ? 4 : 5;
  const col = (k: number) => ws.getColumn(k).letter;
  const end = col(m), mid = col(m - 1);
  const range = (key: string) => `${key}${first}:${key}${last}`;
  const subtotal = (k: number) => `SUBTOTAL(109,${range(col(k))})`;
  const average = (k: number) => `IFERROR(SUBTOTAL(101,${range(col(k))}),"")`;
  const attendance = (r: number) => `IF(${mid}${r}=0,"",(${col(start)}${r}+${col(start + 1)}${r})/${mid}${r})`;
  function band(r: number, a: number, b: number, value: ExcelJS.CellValue, opt: Style) {
    if (b > a) ws.mergeCells(r, a, r, b);
    const cell = ws.getCell(r, a);
    cell.value = typeof value === 'string' ? safeCell(value) : value;
    style(cell, { indent: 1, ...opt });
  }
  const headers = labels.map((s, i) => {
    if (!grade || i < 3 || s.length <= widths[i] - 3) return s;
    return s.trim().split(/\s+/).reduce((lines, word) => {
      const prev = lines.length - 1;
      if (prev < 0 || lines[prev].length + 1 + word.length > widths[i] - 3) lines.push(word);
      else lines[prev] += ' ' + word;
      return lines;
    }, [] as string[]).join('\n');
  });
  const headerLines = Math.max(...headers.map((s, i) => s.split('\n').reduce((n, word) => n + Math.ceil(word.length / (widths[i] - 3)), 0)));
  [35, 23, 5, 18, 25, 6, Math.min(400, Math.max(37, 15 * headerLines + 6))].forEach((h, i) => { ws.getRow(i + 1).height = h; });
  const bar = { bg: '083C42', fg: 'FFFFFF', bold: true };
  const brandStart = m > 5 ? m - 1 : m;
  band(1, 1, 3, title, { ...bar, size: 18 });
  band(1, 4, brandStart - 1, [meta.school, meta.npsn && 'NPSN ' + meta.npsn].filter(Boolean).join('     /     '),
    { ...bar, size: 12, fg: 'D6F1EE', align: 'right' });
  band(1, brandStart, m, meta.brand, { bg: '063239', fg: 'FFCB68', size: 15, bold: true, align: 'center', indent: 0 });
  const strap = { bg: 'E6F0F0', fg: '24535A', size: 10.5 };
  band(2, 1, 3, [meta.scope, meta.semester].filter(Boolean).join('    /    '), { ...strap, bold: true });
  band(2, 4, brandStart - 1, (grade ? 'Periode penilaian    ' : 'Periode absensi    ') + meta.period, { ...strap, align: 'right' });
  const tag = { grades: 'NILAI AKHIR', daily: 'HARIAN', lesson: 'PER PELAJARAN', teachers: 'GURU' }[report.kind];
  band(2, brandStart, m, tag, { bg: 'FFF0D1', fg: '87520F', bold: true, size: 9.5, align: 'center', indent: 0 });

  const highest = rows.reduce<Score>((max, r) => r.summary === null ? max : Math.max(max ?? r.summary, r.summary), null);
  const metrics: [string, string, Score, string][] = [
    [staff ? 'GURU DITAMPILKAN' : 'SISWA DITAMPILKAN', `SUBTOTAL(103,${range('C')})`, rows.length, int],
    grade ? ['RATA-RATA KELAS', average(m - 1), totals.summary, score]
      : [staff ? 'DINAS' : 'TERLAMBAT', subtotal(start + 1), totals.values[1], '0" kali"'],
    grade ? ['RATA-RATA TERTINGGI', `IF(SUBTOTAL(102,${range(mid)})=0,"",SUBTOTAL(104,${range(mid)}))`, highest, score]
      : ['ALPA', subtotal(m - 2), totals.values.at(-1) ?? 0, '0" kali"'],
    grade ? ['NILAI BELUM DIISI', subtotal(m), totals.last, int]
      : ['TINGKAT KEHADIRAN', end + foot, totals.last, pct],
  ];
  ends.forEach((b, k) => {
    const a = (ends[k - 1] ?? 0) + 1;
    const [label, expression, result, pattern] = metrics[k];
    const warn = k === (grade ? 3 : 2), highlight = k === (grade ? 1 : 3);
    const opt: Style = {
      bg: warn ? 'FFF4DE' : highlight ? 'D9F2EC' : 'F0F5F6', fg: warn ? amber : highlight ? '08645B' : '395862',
      bold: true, align: 'center', indent: 0,
    };
    band(4, a, b, label, { ...opt, size: 9.5 });
    band(5, a, b, rows.length ? formula(expression, result) : (result ?? '—'),
      { ...opt, fg: warn ? '884802' : highlight ? strong : ink, size: 16, num: pattern });
  });
  headers.forEach((label, i) => {
    const k = i + 1, left = k === 2 || k === 3;
    band(7, k, k, label, {
      bold: true, fg: 'FFFFFF', bg: k <= 3 ? '16525A' : k >= m - 1 ? '09535B' : '08716E',
      wrap: true, size: 10.5, align: left ? 'left' : 'center', indent: left ? 1 : 0,
      edges: { right: border('448384', 'hair') },
    });
  });

  rows.forEach((row, i) => {
    const r = first + i;
    ws.getRow(r).height = Math.min(400, Math.max(21, Math.ceil(row.name.length / 30) * 15 + 4));
    function add(k: number, value: ExcelJS.CellValue, num: string, opt: Style = {}) {
      band(r, k, k, value, {
        num, align: 'center', indent: 0, bg: i % 2 ? 'F2F7F8' : 'FFFFFF',
        edges: { bottom: border('DFE9EA', 'hair'), ...(k === 3 || k === m - 2 ? { right: border('D6E6E6') } : {}) },
        ...opt,
      });
    }
    add(1, formula('ROW()-7', i + 1), int, { fg: '4C666C', size: 10 });
    add(2, row.id, '@', { align: 'left', indent: 1, size: 10.5, fg: '385563' });
    add(3, row.name, '@', { align: 'left', indent: 1, wrap: true, bold: true, size: 10.5 });
    if (start === 5) add(4, row.className, '@', { fg: '385563' });
    row.values.forEach((v, j) => {
      add(start + j, v, grade ? score : int, { fg: '1D4357' });
      ws.getCell(r, start + j).dataValidation = grade
        ? { type: 'decimal', operator: 'between', formulae: [0, 100], allowBlank: true, showErrorMessage: true, error: 'Isi nilai dari 0 sampai 100.' }
        : { type: 'whole', operator: 'greaterThanOrEqual', formulae: [0], showErrorMessage: true, error: 'Isi jumlah dengan bilangan bulat mulai dari 0.' };
    });
    const mint = { fg: strong, bold: true, bg: i % 2 ? 'DCF1EE' : 'E7F7F3' };
    const inputs = `${col(start)}${r}:${col(m - 2)}${r}`;
    if (grade) {
      add(m - 1, formula(`IF(COUNT(${inputs})=0,"",ROUND(AVERAGE(${inputs}),2))`, row.summary), score, mint);
      add(m, formula(`COLUMNS(${inputs})-COUNT(${inputs})`, row.last), int, { fg: '597079' });
    } else {
      add(m - 1, formula(`SUM(${inputs})`, row.summary), int, { bg: i % 2 ? 'E5EEF0' : 'EDF4F5', bold: true });
      add(m, formula(attendance(r), row.last), pct, { ...mint, align: 'right', indent: 1 });
    }
  });

  ws.getRow(foot).height = 24;
  const totalStyle = { bg: 'D0E8E7', fg: '093E44', bold: true, size: 10.5, edges: { top: border('418985'), bottom: border('BBDAD9') } };
  if (rows.length) {
    ws.autoFilter = `A7:${end}${last}`;
    const mark = (ref: string, expression: string, priority: number) => ws.addConditionalFormatting({
      ref, rules: [{ priority, type: 'expression', formulae: [expression], style: {
        fill: { type: 'pattern', pattern: 'solid', bgColor: color('FFE7B4'), fgColor: color('FFE7B4') },
        font: { bold: true, color: color(amber) },
      } }],
    });
    if (grade) {
      mark(`D8:${col(m - 2)}${last}`, 'ISBLANK(D8)', 1);
      mark(range(end), `${end}8>0`, 2);
    } else {
      mark(range(col(m - 2)), `${col(m - 2)}8>0`, 1);
      const bar: ExcelJS.DataBarRuleType & { color: Partial<ExcelJS.Color> } = {
        type: 'dataBar', priority: 2, color: color('8DDACC'), gradient: false, showValue: true,
        cfvo: [{ type: 'num', value: 0 }, { type: 'num', value: 1 }],
      };
      ws.addConditionalFormatting({ ref: range(end), rules: [bar] });
    }
    band(foot, 1, start - 1, grade ? 'Rata-rata per mata pelajaran' : 'Total', totalStyle);
    [...totals.values, totals.summary, totals.last].forEach((v, i) => {
      const k = start + i, isAverage = grade && k < m, isRate = !grade && k === m;
      const expr = isAverage ? average(k) : isRate ? attendance(foot) : subtotal(k);
      band(foot, k, k, formula(expr, v), {
        ...totalStyle, num: isAverage ? score : isRate ? pct : int, align: isRate ? 'right' : 'center', indent: isRate ? 1 : 0,
      });
    });
  } else {
    band(foot, 1, m, 'Tidak ada data pada periode ini', { ...totalStyle, align: 'center' });
  }
  ws.getRow(foot + 1).height = 6;
  ws.getRow(foot + 2).height = 22;
  ws.getRow(foot + 3).height = 19;
  const note = { fg: '39575D', bg: 'F1F6F7', size: 10 };
  band(foot + 2, 1, 3, grade ? 'Sel kuning menandai nilai yang belum diisi.' : 'Sel kuning menandai ketidakhadiran tanpa keterangan.', note);
  band(foot + 2, 4, m, grade ? 'Rata-rata memperhitungkan nilai nol dan mengabaikan sel kosong.' : report.notes[1][1], note);
  band(foot + 3, 1, 3, rows.length ? 'Ringkasan mengikuti filter tabel.' : meta.scope, { fg: '4D666F', size: 9.5 });
  band(foot + 3, 4, m, meta.exported, { fg: '4D666F', size: 9.5, align: 'right' });
  ws.pageSetup.printArea = `A1:${end}${foot + 3}`;
  return Buffer.from(await wb.xlsx.writeBuffer());
}
