/** Nilai tetap numerik untuk Excel. Null berbeda dari nol pada kedua format. */
export interface ReportMeta {
  brand: string;
  school: string;
  npsn: string | null;
  scope: string;
  semester: string;
  period: string;
  exported: string;
}

interface Person { name: string }
interface Student extends Person { nis: string | null }
interface Attendance extends Person { hadir: number; sakit: number; izin: number; alpa: number }
type StudentAttendance = Student & Attendance & { className: string; terlambat: number };
type TeacherAttendance = Attendance & { nip: string | null; dinas: number; terlambat?: number };
type Grades = Student & { finals: Record<string, number | null>; average: number | null };

export type Score = number | null;
type Measures = { values: Score[]; summary: Score; last: Score };
export interface Report {
  kind: 'grades' | 'daily' | 'lesson' | 'teachers';
  title: string;
  sheet: string;
  meta: ReportMeta;
  labels: string[];
  rows: (Measures & { id: string | null; name: string; className?: string })[];
  totals: Measures;
  notes: [string, string][];
  caption: string;
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const mean = (values: Score[]) => {
  const filled = values.filter((v): v is number => v !== null);
  return filled.length ? sum(filled) / filled.length : null;
};

export function gradeReport(meta: ReportMeta, subjects: string[], items: Grades[]): Report {
  const rows = items.map(({ name, nis, finals, average }) => {
    const values = subjects.map((s) => finals[s] ?? null);
    return { name, id: nis, values, summary: average, last: values.filter((v) => v === null).length };
  });
  const missing = sum(rows.map((r) => r.last));
  const count = subjects.length * rows.length;
  const incomplete = rows.filter((r) => r.last > 0).length;
  return {
    kind: 'grades', title: 'Rekap nilai akhir', sheet: 'Nilai siswa', meta, rows,
    labels: ['No.', 'NIS', 'Nama siswa', ...subjects, 'Rata-rata', 'Belum diisi'],
    totals: {
      values: subjects.map((_, i) => mean(rows.map((r) => r.values[i]))),
      summary: mean(rows.map((r) => r.summary)), last: missing,
    },
    notes: [
      ['Kelengkapan', `${count - missing} dari ${count} nilai sudah diisi. ${incomplete ? `Nilai ${incomplete} siswa belum lengkap.` : ''}`],
      ['Perhitungan', 'Tanda “—” berarti nilai belum diisi. Rata-rata hanya mencakup nilai yang sudah diisi, termasuk nol.'],
    ],
    caption: `${subjects.length} mata pelajaran`,
  };
}

function attendance(values: number[]) {
  const summary = sum(values);
  return { values, summary, last: summary ? (values[0] + values[1]) / summary : null };
}

export function attendanceReport(meta: ReportMeta, data:
  | { type: 'daily' | 'lesson'; items: StudentAttendance[] }
  | { type: 'teachers'; items: TeacherAttendance[] },
): Report {
  const staff = data.type === 'teachers';
  const lesson = data.type === 'lesson';
  const extra = staff ? 'Dinas' : 'Terlambat';
  // Terlambat masuk jumlah catatan guru. Hanya hadir dan dinas yang masuk pembilang.
  const late = staff && data.items.some((r) => r.terlambat);
  const rows = data.items.map((r) => ({
    name: r.name, id: 'nis' in r ? r.nis : r.nip,
    className: 'className' in r ? r.className : undefined,
    ...attendance([r.hadir, 'dinas' in r ? r.dinas : r.terlambat, ...(late ? [r.terlambat ?? 0] : []), r.sakit, r.izin, r.alpa]),
  }));
  const totals = attendance(Array.from({ length: late ? 6 : 5 }, (_, i) => sum(rows.map((r) => r.values[i]))));
  const [present, other] = totals.values;
  const records = lesson ? 'catatan per pelajaran' : 'catatan harian';
  return {
    kind: data.type, title: staff ? 'Rekap kehadiran guru' : 'Rekap absensi siswa',
    sheet: staff ? 'Kehadiran guru' : 'Absensi siswa', meta, rows, totals,
    labels: ['No.', ...(staff ? ['NIP', 'Nama guru'] : ['NIS', 'Nama siswa', 'Kelas']),
      'Hadir', extra, ...(late ? ['Terlambat'] : []), 'Sakit', 'Izin', 'Alpa', 'Tercatat', 'Kehadiran'],
    notes: [
      ['Ringkasan', `${present + other} dari ${totals.summary} ${records} dihitung sebagai kehadiran, termasuk ${other} catatan ${extra.toLowerCase()}.`],
      ['Perhitungan', `Persentase kehadiran = (hadir + ${extra.toLowerCase()}) ÷ total ${lesson ? 'pertemuan' : 'hari'} tercatat × 100%.`],
    ],
    caption: `${totals.summary} ${records}`,
  };
}
