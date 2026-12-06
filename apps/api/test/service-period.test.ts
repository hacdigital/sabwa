import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addMonths, billingState, renewalStart } from '../src/common/lib/service-period';

const now = new Date('2026-11-20T00:00:00Z');
const d = (n: number) => new Date(now.getTime() + n * 86_400_000);

test('addMonths menjepit hari akhir bulan', () => {
  assert.equal(addMonths(new Date('2026-08-31T10:00:00Z'), 6).toISOString(), '2027-02-28T10:00:00.000Z');
  assert.equal(addMonths(new Date('2026-07-13T00:00:00Z'), 6).toISOString(), '2027-01-13T00:00:00.000Z');
});

test('billingState: urutan status dan tingkat pengingat', () => {
  assert.equal(billingState({ isActive: false, hasPeriod: false, endsAt: null }, now).state, 'MENUNGGU_AKTIVASI');
  assert.equal(billingState({ isActive: true, hasPeriod: true, endsAt: d(100) }, now).state, 'AKTIF');
  assert.equal(billingState({ isActive: true, hasPeriod: true, endsAt: d(20) }, now).level, 'info');
  assert.equal(billingState({ isActive: true, hasPeriod: true, endsAt: d(10) }, now).level, 'warn');
  assert.equal(billingState({ isActive: true, hasPeriod: true, endsAt: d(3) }, now).level, 'danger');
  assert.equal(billingState({ isActive: true, hasPeriod: true, endsAt: d(-0.5) }, now).state, 'JATUH_TEMPO');
  assert.equal(billingState({ isActive: true, hasPeriod: true, endsAt: d(-3) }, now).state, 'PERLU_KONFIRMASI');
  assert.equal(billingState({ isActive: false, hasPeriod: true, endsAt: d(-3) }, now).state, 'NONAKTIF');
});

test('renewalStart: tidak menghilangkan sisa hari bila diperpanjang lebih awal', () => {
  assert.equal(renewalStart(d(10), now).getTime(), d(10).getTime());
  assert.equal(renewalStart(d(-3), now).getTime(), now.getTime());
});
