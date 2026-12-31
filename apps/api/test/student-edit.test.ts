import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BadRequestException, ConflictException, NotFoundException, ValidationPipe } from '@nestjs/common';
import type { TenantUser, Tx } from '../src/common/types';
import { PlanLimits } from '../src/common/plan-limits.service';
import type { AuditService } from '../src/common/audit.service';
import type { PrismaService } from '../src/prisma/prisma.service';
import { ContactPatchDto, StudentDto, StudentPatchDto } from '../src/school/student.dto';
import { PeopleService } from '../src/school/people.service';

const admin = { tenantId: 'sekolah', id: 'admin', role: 'ADMIN' } as TenantUser;

function fixture({ missingNisn = false, hasClass = true } = {}) {
  const student = { id: 'siswa', fullName: 'Dina', nis: '001', nisn: missingNisn ? null : '002', entryYear: 2025, gender: 'P', status: 'NONAKTIF' };
  const updates: unknown[] = [];
  const audit: string[] = [];
  const moves: unknown[] = [];
  let quotas = 0;
  const tx = {
    studentProfile: {
      findFirst: ({ where }: { where: Record<string, unknown> }) => {
        if (where.id === student.id && where.deletedAt === null) return student;
        if (where.nis === '003' || where.nisn === '004') return { id: 'lain' };
        return null;
      },
      update: ({ data }: { data: unknown }) => updates.push(data),
    },
    schoolClass: { findUnique: () => ({ academicYearId: 'tahun' }) },
    enrollment: {
      findFirst: ({ where }: { where: { classId: string } }) => hasClass && (!where.classId || where.classId === 'lama') ? { id: 'aktif' } : null,
      updateMany: ({ where }: { where: unknown }) => moves.push(where),
      create: ({ data }: { data: unknown }) => moves.push(data),
    },
  } as unknown as Tx;
  const limits = new PlanLimits();
  limits.assertStudentQuota = async () => { quotas++; };
  const service = new PeopleService(
    { forTenant: (tenantId: string, fn: (t: Tx) => Promise<unknown>) => {
      assert.equal(tenantId, admin.tenantId);
      return fn(tx);
    } } as PrismaService,
    { log: async (t, event) => { assert.equal(t, tx); audit.push(event.action); } } as AuditService,
    null!, limits, null!,
  );
  return { service, updates, audit, moves, quotas: () => quotas };
}

const pipe = new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true });
const validate = (metatype: typeof StudentDto | typeof StudentPatchDto | typeof ContactPatchDto, body: unknown) =>
  pipe.transform(body, { type: 'body', metatype });
const guardian = { name: 'Budi', relation: 'Ayah', phone: '081234567890' };
const profile = {
  fullName: 'Dina Putri', nis: '001', nisn: '002', gender: 'P', entryYear: 2025,
  classId: 'e0f5b371-ed90-49e9-8eae-9bddb8322019',
};
const complete = { ...profile, contacts: [guardian] };

test('tambah siswa mewajibkan seluruh biodata, kelas dan minimal satu kontak lengkap', async () => {
  const student = await validate(StudentDto, { ...complete, nis: ' 001 ', contacts: [{ ...guardian, name: ' Budi ' }] });
  assert.equal(student.nis, '001');
  assert.equal(student.contacts[0].name, 'Budi');
  for (const key of Object.keys(complete)) {
    for (const value of [undefined, null, '', '   ']) {
      await assert.rejects(validate(StudentDto, { ...complete, [key]: value }), BadRequestException, key);
    }
  }
  for (const contacts of [[], [null], [{}], [[]], [guardian, { ...guardian, relation: '  ' }]]) {
    await assert.rejects(validate(StudentDto, { ...complete, contacts }), BadRequestException);
  }
  for (const key of Object.keys(guardian)) {
    for (const value of [undefined, null, '', '   ']) {
      await assert.rejects(validate(StudentDto, { ...complete, contacts: [{ ...guardian, [key]: value }] }), BadRequestException, key);
      if (value !== undefined) await assert.rejects(validate(ContactPatchDto, { [key]: value }), BadRequestException, key);
    }
  }
});

test('ubah siswa boleh mengirim sebagian kolom tetapi tidak boleh mengosongkannya', async () => {
  const patch = await validate(StudentPatchDto, { nis: ' 0007 ' });
  assert.equal(patch.nis, '0007');
  for (const key of [...Object.keys(profile), 'status']) {
    for (const value of [null, '', '   ']) {
      await assert.rejects(validate(StudentPatchDto, { [key]: value }), BadRequestException, key);
    }
  }
  const f = fixture();
  await f.service.updateStudent(admin, 'siswa', { fullName: ' Dina ', nis: ' 0007 ', classId: 'lama' });
  assert.deepEqual(f.updates, [{ nis: '0007' }]);
  assert.deepEqual(f.audit, ['UPDATE']);
  assert.deepEqual(f.moves, []);
  assert.equal(f.quotas(), 0);
});

test('perubahan ditolak sampai data lama dan penempatan kelas lengkap', async () => {
  const f = fixture({ missingNisn: true, hasClass: false });
  await assert.rejects(f.service.updateStudent(admin, 'siswa', {}), BadRequestException);
  await assert.rejects(f.service.updateStudent(admin, 'siswa', { fullName: 'Dina Putri', classId: 'baru' }), /NISN/);
  await assert.rejects(f.service.updateStudent(admin, 'siswa', { nisn: '0007' }), /kelas/);
  assert.deepEqual([f.updates, f.audit, f.moves], [[], [], []]);
  await f.service.updateStudent(admin, 'siswa', { nisn: '0007', classId: 'baru' });
  assert.deepEqual(f.updates, [{ nisn: '0007' }]);
  assert.deepEqual(f.audit, ['UPDATE', 'MOVE_CLASS']);
});

test('nama kosong, NIS atau NISN ganda dan siswa yang tidak tersedia ditolak sebelum perubahan', async () => {
  const f = fixture();
  await assert.rejects(f.service.updateStudent(admin, 'siswa', { fullName: '  ' }), BadRequestException);
  await assert.rejects(f.service.updateStudent(admin, 'siswa', { nis: '003 ', classId: 'baru' }), ConflictException);
  await assert.rejects(f.service.updateStudent(admin, 'siswa', { nisn: '004' }), ConflictException);
  await assert.rejects(f.service.updateStudent(admin, 'arsip', { status: 'AKTIF' }), NotFoundException);
  assert.deepEqual([f.updates, f.audit, f.moves], [[], [], []]);
});

test('aktivasi dan perpindahan kelas memeriksa kuota dan mencatat kedua tindakan', async () => {
  const f = fixture();
  await f.service.updateStudent(admin, 'siswa', { status: 'AKTIF', classId: 'baru' });
  assert.equal(f.quotas(), 1);
  assert.deepEqual(f.updates, [{ status: 'AKTIF' }]);
  assert.deepEqual(f.moves, [
    { studentId: 'siswa', academicYearId: 'tahun', endedAt: null },
    { studentId: 'siswa', academicYearId: 'tahun', classId: 'baru', tenantId: 'sekolah' },
  ]);
  assert.deepEqual(f.audit, ['UPDATE', 'MOVE_CLASS']);
});
