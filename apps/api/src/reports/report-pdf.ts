import PDFDocument from 'pdfkit';
import type { Report, Score } from './report';

const color = {
  ink: '#13282F', muted: '#435861', rule: '#869C9F', outline: '#56737A', header: '#DCEDEB', head: '#103F44',
  band: '#F5F8F8', key: '#E5F3F0', keyAlt: '#E0EFED', brand: '#096C6B', total: '#CEE7E4', strong: '#034D4C',
  warn: '#784601', warnBg: '#FFF0CE', gold: '#EDA627',
};
const mono: typeof color = {
  ink: '#121212', muted: '#333333', rule: '#858585', outline: '#3F3F3F', header: '#ECECEC', head: '#111111',
  band: '#FFFFFF', key: '#FFFFFF', keyAlt: '#FFFFFF', brand: '#272727', total: '#EAEAEA', strong: '#000000',
  warn: '#111111', warnBg: '#EEEEEE', gold: '#272727',
};
type Ink = keyof typeof color;
type Face = 'regular' | 'medium' | 'bold';
type Style = { face?: Face; size?: number; ink?: Ink; align?: 'left' | 'center' | 'right'; spacing?: number };
type Cell = { lines: string[]; style: Style; fill?: Ink };
type Row = { cells: Cell[]; height: number };
const score = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat('id-ID', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });
const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);

// A4 lanskap. Sisakan 25 mm hingga tepi luar garis tabel untuk lubang jilid di setiap halaman.
const left = 25 * 72 / 25.4 + 0.5;
const right = 841.89 - 30;
const full = right - left;
const top = 99, bottom = 483, totalHeight = 22;

export function renderPdf(report: Report, monochrome: boolean): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const { meta, title } = report;
    const doc = new PDFDocument({
      autoFirstPage: false, size: 'A4', layout: 'landscape', margin: 0, lang: 'id-ID',
      info: { Title: `${title} | ${meta.brand}`, Author: meta.brand, Subject: `${meta.school} · ${meta.period}` },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('error', reject);
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.registerFont('regular', require.resolve('@fontsource/roboto/files/roboto-latin-400-normal.woff'));
    doc.registerFont('medium', require.resolve('@fontsource/roboto/files/roboto-latin-500-normal.woff'));
    doc.registerFont('bold', require.resolve('@fontsource/roboto/files/roboto-latin-700-normal.woff'));
    drawReport(doc, report, monochrome ? mono : color);
    doc.end();
  });
}

function drawReport(doc: PDFKit.PDFDocument, report: Report, palette: typeof color) {
  const { meta, rows, totals, labels } = report;
  const grade = report.kind === 'grades', staff = report.kind === 'teachers';
  const start = grade || staff ? 3 : 4;
  const line = (x: number, y: number, x2: number, y2: number, ink: Ink, pt: number) =>
    doc.lineWidth(pt).strokeColor(palette[ink]).moveTo(x, y).lineTo(x2, y2).stroke();
  const fill = (x: number, y: number, w: number, h: number, ink: Ink) => doc.rect(x, y, w, h).fill(palette[ink]);
  function width(text: string, style: Style) {
    return doc.font(style.face ?? 'regular').fontSize(style.size ?? 10).widthOfString(text, { characterSpacing: style.spacing ?? 0 });
  }
  function fit(text: string, max: number, style: Style) {
    if (width(text, style) <= max) return text;
    let end = Math.min(text.length, Math.ceil(max));
    while (end && width(text.slice(0, end) + '…', style) > max) end--;
    return text.slice(0, end) + '…';
  }
  function put(text: string, x: number, y: number, style: Style, max = full) {
    const value = fit(text.replace(/\s+/g, ' '), max, style);
    const w = width(value, style);
    const offset = style.align === 'center' ? w / 2 : style.align === 'right' ? w : 0;
    doc.fillColor(palette[style.ink ?? 'ink']).text(value, x - offset, y + (style.size ?? 10) * 0.34,
      { lineBreak: false, baseline: 'alphabetic', characterSpacing: style.spacing ?? 0 });
    return w;
  }
  function wrap(text: string, max: number, style: Style) {
    const lines: string[] = [];
    let current = '';
    for (const word of text.trim().split(/\s+/)) {
      const next = current ? current + ' ' + word : word;
      if (width(next, style) <= max) { current = next; continue; }
      if (current) lines.push(current);
      current = '';
      for (const char of word) {
        if (width(current + char, style) > max) { lines.push(current); current = ''; }
        current += char;
      }
    }
    lines.push(current);
    return lines;
  }

  function frame(page: number, count: number, caption: string) {
    doc.addPage();
    const tag = { grades: 'NILAI AKHIR', teachers: 'GURU', daily: 'HARIAN', lesson: 'PER PELAJARAN' }[report.kind];
    const tagWidth = put(tag, right, 25.5, { align: 'right', size: 8.25, spacing: 1.15, face: 'bold', ink: 'muted' });
    fill(right - tagWidth - 13, 22.4, 6.1, 6.1, 'gold');
    const schoolWidth = put(meta.school, left, 25, { face: 'bold', size: 12.3, ink: 'head' }, full - tagWidth - 165);
    if (meta.npsn) {
      line(left + schoolWidth + 11, 19.5, left + schoolWidth + 11, 30.5, 'rule', 0.65);
      put('NPSN ' + meta.npsn, left + schoolWidth + 22, 25.5, { size: 9.5, ink: 'muted', face: 'medium' }, 120);
    }
    line(left, 40, right, 40, 'head', 1);
    line(left, 42.7, right, 42.7, 'outline', 0.35);
    put(report.title.toUpperCase(), left + full / 2, 62, { size: 18.75, face: 'bold', spacing: 0.62, align: 'center' });
    const info: Style = { size: 10, face: 'medium', ink: 'muted' };
    const parts = [meta.scope, meta.semester, meta.period, rows.length + (staff ? ' guru' : ' siswa'), caption].filter(Boolean);
    const gap = 20;
    const span = () => sum(parts.map((s) => width(s, info))) + gap * (parts.length - 1);
    if (span() > full) info.size = 9;
    for (const i of [0, 1]) {
      if (span() > full) parts[i] = fit(parts[i], Math.max(82, width(parts[i], info) - (span() - full)), info);
    }
    let x = left + (full - span()) / 2;
    parts.forEach((part, i) => {
      x += put(part, x, 82.3, info);
      if (i + 1 < parts.length) line(x + gap / 2, 78, x + gap / 2, 87, 'rule', 0.55);
      x += gap;
    });
    line(left, 548, right, 548, 'outline', 0.6);
    const brand = put(meta.brand, left, 565, { face: 'bold', ink: 'brand', size: 10.4, spacing: 0.85 }, 190);
    line(left + brand + 10, 560, left + brand + 10, 570, 'rule', 0.6);
    put(meta.exported, left + brand + 20, 565, { ink: 'muted', size: 8.6 }, full - brand - 140);
    put(`Halaman ${page} dari ${count}`, right, 565, { align: 'right', face: 'medium', ink: 'muted', size: 8.9 });
  }

  // Bagi mapel lebar ke beberapa halaman. Identitas dan rata-rata seluruh mapel selalu diulang.
  const pages: ((page: number, count: number) => void)[] = [];
  const n = totals.values.length;
  const groups = grade ? Math.max(1, Math.ceil(n / 10)) : 1;
  for (let group = 0; group < groups; group++) {
    const first = Math.floor(group * n / groups), end = Math.floor((group + 1) * n / groups);
    const caption = groups > 1 ? `Mapel ${first + 1}–${end} dari ${n}` : report.caption;
    const columns = [...labels.slice(0, start), ...labels.slice(start + first, start + end), ...labels.slice(-2)];
    const key = columns.length - (grade ? 2 : 1);
    const accent = grade ? key + 1 : key - 2;
    const header: Style = { face: 'bold', size: grade ? 9.15 : 9.65, ink: 'head' };
    const minWidth = 35;
    const weights = grade ? columns.slice(3, -2).map((s) =>
      Math.min(68, Math.max(minWidth, ...s.split(/\s+/).map((word) => width(word, header) + 5)))) : [];
    const identity = [26, 63, 126], results = [46, 40];
    const available = full - sum(identity) - sum(results);
    // Sediakan lebar minimum untuk angka 100,00 meskipun judul mapel lain sangat panjang.
    const slack = available - minWidth * weights.length;
    const extraWeight = sum(weights) - minWidth * weights.length;
    const subjects = weights.map((w) => minWidth + slack * (extraWeight ? (w - minWidth) / extraWeight : 1 / weights.length));
    if (!subjects.length) identity[2] += available;
    const widths = grade
      ? [...identity, ...subjects, ...results]
      : (staff ? [26, 124, 195, 56, 56, ...(n === 6 ? [70] : []), 56, 56, 56, 67, 86] : [25, 81, 167, 48, 54, 70, 53, 49, 48, 64, 85])
          .map((w, _, all) => w * full / sum(all));
    const edges = [left];
    widths.forEach((w) => edges.push(edges[edges.length - 1] + w));
    function cell(value: string, j: number, style: Style, fill?: Ink): Cell {
      const max = widths[j] - (j === 2 ? 14 : 4);
      const lines = wrap(value, max, style);
      if (lines.length > 10) lines.splice(9, Infinity, fit(lines.slice(9).join(' '), max, style));
      return { lines, style: { ...style, align: j === 2 ? 'left' : 'center' }, fill };
    }
    function drawCells(cells: Cell[], y: number, h: number, offset = 0) {
      cells.forEach((c, idx) => {
        const j = idx + offset;
        if (c.fill) fill(edges[j], y, widths[j], h, c.fill);
        const x = edges[j] + (j === 2 ? 7 : widths[j] / 2);
        c.lines.forEach((value, k) => put(value, x, y + h / 2 + (k - (c.lines.length - 1) / 2) * ((c.style.size ?? 10) + 1.4), c.style));
      });
    }
    const head = columns.map((s, j) => cell(s, j, header));
    const hh = Math.max(grade ? 33 : 26, ...head.map((c) => c.lines.length * 11.2 + 8));
    function numbers(r: { values: Score[]; summary: Score; last: Score }) {
      const values = [...r.values.slice(first, end), r.summary, r.last];
      return values.map((v, i) => v === null ? '—' : grade
        ? (i === values.length - 1 ? String(v) : score.format(v))
        : (i === values.length - 1 ? percent.format(v) : String(v)));
    }
    const foot = numbers(totals).map((v, i) => cell(v, i + start, { ink: 'head', face: 'bold' }));
    const fh = Math.max(totalHeight, ...foot.map((c) => c.lines.length * 11.4 + 5));
    const groupsOfRows: Row[][] = [[]];
    let used = 0;
    const capacity = bottom - top - hh - fh;
    rows.forEach((r, index) => {
      const values = [String(index + 1), r.id ?? '—', r.name, ...(start === 4 ? [r.className ?? '—'] : []), ...numbers(r)];
      const cells = values.map((v, j) => {
        const flag = (grade && j >= start && v === '—') || (j === accent && Number(v) > 0);
        return cell(v, j, {
          face: flag || j === key ? 'bold' : j === 2 ? 'medium' : 'regular',
          ink: flag ? 'warn' : j === key ? 'strong' : j < 2 ? 'muted' : 'ink',
          size: j === 0 ? 9.1 : j === 1 ? 9.55 : 10,
        }, flag ? 'warnBg' : j === key ? (index % 2 ? 'keyAlt' : 'key') : undefined);
      });
      const height = 15.35 + 11.6 * (Math.max(...cells.map((c) => c.lines.length)) - 1);
      if (used && used + height > capacity) { groupsOfRows.push([]); used = 0; }
      groupsOfRows[groupsOfRows.length - 1].push({ cells, height });
      used += height;
    });
    // Seimbangkan dua halaman terakhir jika hanya sedikit baris yang tersisa.
    const tail = groupsOfRows.at(-1)!;
    const prev = groupsOfRows.at(-2);
    if (prev) {
      let prevHeight = sum(prev.map((r) => r.height));
      while (prev.length > 1 && prevHeight - used > 2 * prev.at(-1)!.height) {
        const move = prev.pop()!;
        tail.unshift(move);
        used += move.height;
        prevHeight -= move.height;
      }
    }

    groupsOfRows.forEach((batch, index) => pages.push((page, count) => {
      frame(page, count, caption);
      fill(left, top, full, hh, 'header');
      drawCells(head, top, hh);
      let y = top + hh;
      const last = index === groupsOfRows.length - 1;
      const extra = Math.min(11.65, (capacity - sum(batch.map((r) => r.height))) / Math.max(batch.length, 1));
      batch.forEach((r, i) => {
        const h = r.height + extra;
        if (i % 2) fill(left, y, full, h, 'band');
        drawCells(r.cells, y, h);
        y += h;
        line(left, y, right, y, 'rule', 0.34);
      });
      if (!batch.length) {
        put('Tidak ada data pada periode ini', left + full / 2, y + 16, { align: 'center', ink: 'muted' });
        y += 32;
      }
      const boundary = y;
      if (last && batch.length) {
        fill(left, y, full, fh, 'total');
        put(grade ? 'Rata-rata per mata pelajaran' : 'Total', left + 8, y + fh / 2, { ink: 'head', face: 'bold' });
        drawCells(foot, y, fh, start);
        line(left, y, right, y, 'head', 0.8);
        y += fh;
      }
      edges.forEach((x, j) => {
        const strong = [start, key, 0, widths.length].includes(j);
        const stop = !batch.length && j && j < widths.length ? top + hh : j && j < start ? boundary : y;
        line(x, top, x, stop, strong ? 'outline' : 'rule', strong ? 0.66 : 0.35);
      });
      line(left, top, right, top, 'head', 0.95);
      line(left, top + hh, right, top + hh, 'head', 0.8);
      line(left, y, right, y, 'head', 0.95);
      if (last) report.notes.forEach(([label, note], i) => {
        put(label, left, y + 19.5 + i * 16, { size: 9.3, face: 'bold', ink: 'head' });
        put(note, left + 78, y + 19.5 + i * 16, { size: 9.3, ink: 'muted' }, full - 78);
      });
      if (groups > 1) put('Kolom rata-rata dan jumlah nilai yang belum diisi mencakup seluruh mata pelajaran.', left, 535, { size: 9.3, ink: 'muted' });
    }));
  }
  pages.forEach((render, i) => render(i + 1, pages.length));
}
