import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Tx } from '../types';

export type PageOptions = { page?: number; pageSize?: number; sort?: string; direction?: string };

/** Kolom dan arah selalu berasal dari potongan SQL yang ditentukan aplikasi. */
export function tableOrder(options: PageOptions, columns: Record<string, Prisma.Sql>, fallback: Prisma.Sql) {
  const { sort, direction } = options;
  if (direction !== undefined && direction !== 'asc' && direction !== 'desc') {
    throw new BadRequestException('Arah pengurutan tidak valid');
  }
  if (!sort) return fallback;
  if (typeof sort !== 'string' || !Object.hasOwn(columns, sort)) {
    throw new BadRequestException('Kolom pengurutan tidak valid');
  }
  const dir = direction === 'desc' ? Prisma.sql`DESC` : Prisma.sql`ASC`;
  return Prisma.sql`${columns[sort]} ${dir} NULLS LAST, ${fallback}`;
}

/** Sumber kueri sudah difilter di dalam transaksi sekolah. Akhiri urutan dengan ID unik agar halaman stabil. */
export async function tablePage<T>(tx: Tx, options: PageOptions, query: {
  select: Prisma.Sql; source: Prisma.Sql; order: Prisma.Sql;
}) {
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 25));
  if (!Number.isSafeInteger(page) || !Number.isSafeInteger(pageSize)) {
    throw new BadRequestException('Halaman tidak valid');
  }
  const [count] = await tx.$queryRaw<{ total: number }[]>`SELECT count(*)::int AS total ${query.source}`;
  const rows = await tx.$queryRaw<T[]>`
    SELECT ${query.select} ${query.source} ORDER BY ${query.order}
    LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`;
  return { total: count.total, page, pageSize, rows };
}
