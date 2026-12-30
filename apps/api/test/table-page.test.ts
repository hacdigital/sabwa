import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { tableOrder, tablePage } from '../src/common/lib/table-page';
import type { Tx } from '../src/common/types';

const columns = { student: Prisma.sql`lower(s.full_name)`, sentAt: Prisma.sql`n.sent_at` };
const fallback = Prisma.sql`n.created_at DESC, n.id`;

test('urutan tabel mempertahankan urutan awal dan menempatkan data kosong di bawah', () => {
  assert.equal(tableOrder({}, columns, fallback).text, fallback.text);
  assert.equal(tableOrder({ sort: 'student' }, columns, fallback).text,
    'lower(s.full_name) ASC NULLS LAST, n.created_at DESC, n.id');
  assert.equal(tableOrder({ sort: 'sentAt', direction: 'desc' }, columns, fallback).text,
    'n.sent_at DESC NULLS LAST, n.created_at DESC, n.id');
});

test('kolom dan arah di luar daftar pilihan ditolak', () => {
  for (const options of [{ sort: 'unknown' }, { sort: 'constructor' }, { sort: 'student', direction: 'invalid' }]) {
    assert.throws(() => tableOrder(options, columns, fallback), BadRequestException);
  }
});

test('filter yang sama berlaku untuk hitungan dan halaman, pengurutan mendahului batas halaman', async () => {
  const calls: Prisma.Sql[] = [];
  const tx = {
    async $queryRaw(strings: TemplateStringsArray, ...args: unknown[]) {
      calls.push(Prisma.sql(strings, ...args));
      return calls.length === 1 ? [{ total: 101 }] : [{ id: 'last' }];
    },
  } as unknown as Tx;
  const result = await tablePage(tx, { page: 2, pageSize: 500 }, {
    select: Prisma.sql`n.id`,
    source: Prisma.sql`FROM notification_queue n WHERE n.status = ${'SENT'}`,
    order: tableOrder({ sort: 'sentAt' }, columns, fallback),
  });
  assert.deepEqual(calls[0].values, ['SENT']);
  assert.deepEqual(calls[1].values, ['SENT', 100, 100]);
  assert.match(calls[1].text, /ORDER BY n.sent_at ASC NULLS LAST, n.created_at DESC, n.id\s+LIMIT .* OFFSET /);
  assert.deepEqual(result, { total: 101, page: 2, pageSize: 100, rows: [{ id: 'last' }] });
});
