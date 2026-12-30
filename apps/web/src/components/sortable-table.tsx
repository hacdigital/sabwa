'use client';
import { useMemo, useState, type ReactNode } from 'react';

type Sort = { key: string; direction: 'asc' | 'desc' };
type CellValue = string | number | null | undefined;
type Column<T> = {
  key: string;
  label: string;
  value?: (row: T) => CellValue;
  details?: ReactNode;
};

const collator = new Intl.Collator('id-ID', { numeric: true, sensitivity: 'base' });

type LocalSort<T> = Sort & Pick<Column<T>, 'value'>;

function orderRows<T>(rows: T[], { key, direction, value }: LocalSort<T>) {
  const read = value ?? ((row: T) => (row as Record<string, CellValue>)[key]);
  const sign = direction === 'asc' ? 1 : -1;
  // Data kosong tetap di bawah, termasuk saat urutan dibalik.
  return [...rows].sort((a, b) => {
    const x = read(a), y = read(b);
    if (x == null || x === '') return y == null || y === '' ? 0 : 1;
    if (y == null || y === '') return -1;
    if (typeof x === 'number' && typeof y === 'number') return sign * (x - y);
    return sign * collator.compare(String(x), String(y));
  });
}

/** Untuk daftar yang dipaginasi server, mulai lagi dari halaman pertama saat urutan berubah. */
export function useServerSort(setPage: (page: number) => void) {
  const [sort, setSort] = useState<Sort | null>(null);
  return {
    sort,
    query: sort ? `&sort=${encodeURIComponent(sort.key)}&direction=${sort.direction}` : '',
    change(next: Sort) { setSort(next); setPage(1); },
  };
}

export function SortableTable<T>({ rows, columns, children, actions, server, compact }: {
  rows: T[];
  columns: Column<T>[];
  children: (row: T) => ReactNode;
  actions?: boolean;
  server?: ReturnType<typeof useServerSort>;
  compact?: boolean;
}) {
  // Pakai nilai ketika judul diklik agar baris tidak berpindah saat guru mengetik.
  const [localSort, setLocalSort] = useState<LocalSort<T> | null>(null);
  const sort = server ? server.sort : localSort;
  const ordered = useMemo(() => localSort ? orderRows(rows, localSort) : rows, [rows, localSort]);

  return (
    <div className="overflow-x-auto -mx-1">
      <table className={compact ? 'w-full text-sm' : 'w-full min-w-[560px]'}>
        <thead>
          <tr>
            {columns.map(({ key, label, details, value }) => {
              const current = sort?.key === key ? sort.direction : null;
              const next = current === 'asc' ? 'desc' : 'asc';
              const hint = `Urutkan ${label} ${next === 'asc' ? 'menaik' : 'menurun'}`;
              return (
                <th key={key} scope="col" className={compact ? 'th !px-1 !py-0' : 'th !py-0'}
                  aria-sort={current === 'asc' ? 'ascending' : current === 'desc' ? 'descending' : undefined}>
                  <button type="button" title={hint} aria-label={hint}
                    onClick={() => server ? server.change({ key, direction: next }) : setLocalSort({ key, direction: next, value })}
                    className={`flex items-center gap-1 min-h-[42px] w-full rounded-lg focus-visible:outline-offset-[-3px] hover:text-brand ${current ? 'text-brand' : ''}`}>
                    {label}
                    <svg width="14" height="16" viewBox="0 0 14 16" fill="none" stroke="currentColor" strokeWidth="1.8"
                      strokeLinecap="round" strokeLinejoin="round" className="no-print shrink-0" aria-hidden="true">
                      <path d="M3.5 6 7 2.5 10.5 6" opacity={current === 'desc' ? 0.22 : 1} />
                      <path d="M3.5 10 7 13.5 10.5 10" opacity={current === 'asc' ? 0.22 : 1} />
                    </svg>
                  </button>
                  {details}
                </th>
              );
            })}
            {actions && <th scope="col" className="th" aria-label="Tindakan" />}
          </tr>
        </thead>
        <tbody>{ordered.map(children)}</tbody>
      </table>
    </div>
  );
}
