export interface GradeItem { weight: number; score: number | null; max: number }

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Nilai akhir (0-100) = rata-rata tertimbang dari komponen yang sudah memiliki nilai.
 * Komponen tanpa nilai TIDAK dianggap 0; hasil null bila belum ada nilai sama sekali.
 */
export function computeFinalGrade(items: GradeItem[]): number | null {
  let acc = 0;
  let w = 0;
  for (const it of items) {
    if (it.score === null || it.score === undefined) continue;
    if (it.max <= 0) continue;
    acc += (it.score / it.max) * 100 * it.weight;
    w += it.weight;
  }
  return w === 0 ? null : round2(acc / w);
}

export function weightsTotal(items: { weight: number }[]): number {
  return round2(items.reduce((a, b) => a + b.weight, 0));
}

export function gradePredicate(score: number | null): string {
  if (score === null) return '-';
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';
  return 'E';
}
