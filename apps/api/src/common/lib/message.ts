import { formatDateId } from './time';

export const DEFAULT_TEMPLATES = {
  LESSON_ABSENCE:
    'Yth. Bapak/Ibu Orang Tua/Wali dari {{nama_siswa}}.\n\nKami informasikan bahwa pada {{tanggal}}, siswa tersebut tercatat tidak hadir tanpa keterangan pada mata pelajaran {{mapel}}, kelas {{kelas}}.\n\nMohon konfirmasi kepada pihak sekolah apabila terdapat informasi tambahan.\n\nTerima kasih.\n\n{{nama_sekolah}}',
  DAILY_ABSENCE:
    'Yth. Bapak/Ibu Orang Tua/Wali dari {{nama_siswa}}.\n\nKami informasikan bahwa pada {{tanggal}}, siswa tersebut tercatat tidak hadir tanpa keterangan pada kehadiran harian sekolah.\n\nMohon konfirmasi kepada pihak sekolah apabila terdapat informasi tambahan.\n\nTerima kasih.\n\n{{nama_sekolah}}',
  DIGEST_ABSENCE:
    'Yth. Bapak/Ibu Orang Tua/Wali dari {{nama_siswa}}.\n\nKami informasikan bahwa pada {{tanggal}}, siswa tersebut tercatat tidak hadir tanpa keterangan pada mata pelajaran berikut: {{mapel}}.\n\nMohon konfirmasi kepada pihak sekolah apabila terdapat informasi tambahan.\n\nTerima kasih.\n\n{{nama_sekolah}}',
} as const;

export const TEMPLATE_VARIABLES = ['nama_siswa', 'tanggal', 'mapel', 'kelas', 'nama_sekolah'] as const;

/** Mengganti {{variabel}}; variabel tak dikenal dibiarkan kosong. Tanggal dikonversi ke DD-MM-YYYY. */
export function renderTemplate(body: string, vars: Record<string, string | undefined>): string {
  const v = { ...vars };
  if (v.tanggal && /^\d{4}-\d{2}-\d{2}$/.test(v.tanggal)) v.tanggal = formatDateId(v.tanggal);
  return body.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (_m, k: string) => v[k] ?? '');
}

export function joinList(items: string[]): string {
  const uniq = [...new Set(items)];
  if (uniq.length <= 1) return uniq.join('');
  return uniq.slice(0, -1).join(', ') + ' dan ' + uniq[uniq.length - 1];
}
