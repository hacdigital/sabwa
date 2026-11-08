import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeIdPhone, maskPhone } from '../src/common/lib/phone';
import { computeScheduledAt, zonedToUtc, isoWeekday, parseHHmm, formatMinutes, dateInTz, isValidDateStr, formatDateId, withinEditWindow } from '../src/common/lib/time';
import { computeFinalGrade, weightsTotal, gradePredicate } from '../src/common/lib/grades';
import { parseCsv, safeCell } from '../src/common/lib/csv';
import { generateTempPassword, passwordProblem } from '../src/common/lib/password';
import { verifyMetaSignature } from '../src/common/lib/signature';
import { renderTemplate, DEFAULT_TEMPLATES, joinList } from '../src/common/lib/message';
import { backoffDelayMs } from '../src/common/lib/backoff';
import { createHmac } from 'node:crypto';

test('normalizeIdPhone', () => {
  assert.equal(normalizeIdPhone('0812-3456-7890'), '+6281234567890');
  assert.equal(normalizeIdPhone('+62 812 3456 7890'), '+6281234567890');
  assert.equal(normalizeIdPhone('6281234567890'), '+6281234567890');
  assert.equal(normalizeIdPhone('81234567890'), '+6281234567890');
  assert.equal(normalizeIdPhone('021123456'), null);
  assert.equal(normalizeIdPhone('abc'), null);
  assert.equal(normalizeIdPhone(''), null);
  assert.equal(normalizeIdPhone('+14155552671'), null);
  assert.equal(maskPhone('+6281234567890'), '+62812****890');
});

test('waktu & zona', () => {
  assert.equal(parseHHmm('07:30'), 450);
  assert.equal(formatMinutes(450), '07:30');
  assert.throws(() => parseHHmm('25:00'));
  assert.equal(isoWeekday('2026-10-30'), 5); // Jumat
  assert.equal(isoWeekday('2026-11-01'), 7); // Minggu
  assert.equal(isValidDateStr('2026-02-30'), false);
  assert.equal(formatDateId('2026-10-30'), '30-10-2026');
  // 17:00 WIB = 10:00 UTC
  assert.equal(zonedToUtc('2026-10-30', '17:00', 'Asia/Jakarta').toISOString(), '2026-10-30T10:00:00.000Z');
  // 23:30 UTC tanggal 29 sudah 30 Okt 06:30 WIB
  assert.equal(dateInTz(new Date('2026-10-29T23:30:00Z'), 'Asia/Jakarta'), '2026-10-30');
});

test('jadwal notifikasi: sebelum jam kirim dan terlambat', () => {
  const before = computeScheduledAt('2026-10-30', '17:00', 'Asia/Jakarta', new Date('2026-10-30T02:00:00Z'));
  assert.equal(before.toISOString(), '2026-10-30T10:00:00.000Z');
  const now = new Date('2026-10-30T11:00:00Z'); // 18:00 WIB, sudah lewat
  const late = computeScheduledAt('2026-10-30', '17:00', 'Asia/Jakarta', now, 5);
  assert.equal(late.getTime(), now.getTime() + 5 * 60000);
});

test('batas waktu ubah absensi', () => {
  const rec = new Date('2026-10-30T01:00:00Z');
  assert.equal(withinEditWindow(rec, 24, new Date('2026-10-30T20:00:00Z')), true);
  assert.equal(withinEditWindow(rec, 24, new Date('2026-10-31T02:00:00Z')), false);
});

test('nilai akhir tertimbang', () => {
  assert.equal(computeFinalGrade([]), null);
  assert.equal(computeFinalGrade([{ weight: 30, score: null, max: 100 }]), null);
  assert.equal(computeFinalGrade([{ weight: 40, score: 80, max: 100 }, { weight: 60, score: 90, max: 100 }]), 86);
  // komponen belum dinilai tidak dihitung 0
  assert.equal(computeFinalGrade([{ weight: 40, score: 80, max: 100 }, { weight: 60, score: null, max: 100 }]), 80);
  // skala maksimum berbeda
  assert.equal(computeFinalGrade([{ weight: 100, score: 45, max: 50 }]), 90);
  assert.equal(weightsTotal([{ weight: 30 }, { weight: 70 }]), 100);
  assert.equal(gradePredicate(85), 'B');
});

test('CSV', () => {
  const rows = parseCsv('﻿nis,nama,hp\r\n1001,"Budi, S.",0812\r\n1002,"Ani ""A""",\r\n\r\n');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].nama, 'Budi, S.');
  assert.equal(rows[1].nama, 'Ani "A"');
  assert.equal(parseCsv('a;b\n1;2')[0].b, '2');
  assert.equal(safeCell('=HYPERLINK("x")'), "'=HYPERLINK(\"x\")");
  assert.equal(safeCell('Budi'), 'Budi');
});

test('kata sandi', () => {
  for (let i = 0; i < 20; i++) {
    const p = generateTempPassword();
    assert.equal(p.length, 12);
    assert.equal(passwordProblem(p), null);
  }
  assert.ok(passwordProblem('pendek1'));
  assert.ok(passwordProblem('hanyahuruftanpaangka'));
});

test('signature webhook', () => {
  const body = '{"a":1}';
  const sig = 'sha256=' + createHmac('sha256', 'rahasia').update(body).digest('hex');
  assert.equal(verifyMetaSignature(body, sig, 'rahasia'), true);
  assert.equal(verifyMetaSignature(body, sig, 'salah'), false);
  assert.equal(verifyMetaSignature(body, undefined, 'rahasia'), false);
  assert.equal(verifyMetaSignature(body, 'sha256=abc', 'rahasia'), false);
});

test('template pesan', () => {
  const msg = renderTemplate(DEFAULT_TEMPLATES.LESSON_ABSENCE, {
    nama_siswa: 'Rafi', tanggal: '2026-10-30', mapel: 'Matematika', kelas: '8B', nama_sekolah: 'SMP Contoh',
  });
  assert.match(msg, /dari Rafi\./);
  assert.match(msg, /pada 30-10-2026/);
  assert.match(msg, /Matematika, kelas 8B/);
  assert.ok(!msg.includes('{{'));
  assert.equal(joinList(['A', 'B', 'C']), 'A, B dan C');
  assert.equal(joinList(['A', 'A']), 'A');
});

test('backoff eksponensial', () => {
  const mid = () => 0.5;
  assert.equal(backoffDelayMs(1, 60000, 3600000, mid), 60000);
  assert.equal(backoffDelayMs(2, 60000, 3600000, mid), 120000);
  assert.equal(backoffDelayMs(3, 60000, 3600000, mid), 240000);
  assert.equal(backoffDelayMs(20, 60000, 3600000, mid), 3600000);
});
