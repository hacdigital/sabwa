import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BadRequestException, ValidationPipe, type Type } from '@nestjs/common';
import { CategoryDto, CategoryPatchDto } from '../src/grades/category.dto';
import { TenantDto, TenantPatchDto } from '../src/platform/tenant.dto';
import { TeacherDto, TeacherPatchDto } from '../src/school/teacher.dto';

const pipe = new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true });
const validate = (metatype: Type, body: unknown) => pipe.transform(body, { type: 'body', metatype });

async function rejectsEmpty(type: Type, body: Record<string, unknown>, keys: string[], required = true) {
  for (const key of keys) {
    for (const value of required ? [undefined, null, '', '   '] : [null, '', '   ']) {
      await assert.rejects(validate(type, { ...body, [key]: value }), BadRequestException, key);
    }
  }
}

test('nama dan email guru wajib valid, NIP dan telepon boleh kosong', async () => {
  const teacher = { fullName: ' Guru Uji ', email: ' guru@contoh.test ' };
  const data = await validate(TeacherDto, teacher);
  assert.equal(data.fullName, 'Guru Uji');
  assert.equal(data.email, 'guru@contoh.test');
  await rejectsEmpty(TeacherDto, teacher, Object.keys(teacher));
  await rejectsEmpty(TeacherPatchDto, teacher, Object.keys(teacher), false);
  await assert.rejects(validate(TeacherPatchDto, { email: 'guru@' }), BadRequestException);
  await assert.rejects(validate(TeacherPatchDto, { fullName: ' A ' }), BadRequestException);
});

test('profil sekolah wajib lengkap dan pembaruan admin mengacu ke akun yang dipilih', async () => {
  const profile = { name: 'SD Contoh', npsn: '01234567', phone: '02123456789', address: 'Jalan Merdeka' };
  const account = { adminName: 'Admin Uji', adminEmail: 'admin@contoh.test' };
  const create = { ...profile, ...account, slug: 'sd-contoh' };
  const update = { ...profile, adminId: 'e0f5b371-ed90-49e9-8eae-9bddb8322019' };
  await validate(TenantDto, create);
  await validate(TenantPatchDto, update);
  await rejectsEmpty(TenantDto, create, Object.keys(create));
  await rejectsEmpty(TenantPatchDto, update, Object.keys(update));
  await rejectsEmpty(TenantPatchDto, update, Object.keys(account), false);
  await assert.rejects(validate(TenantPatchDto, { ...update, adminEmail: 'salah' }), BadRequestException);
});

test('komponen penilaian memerlukan nama, bobot dan nilai maksimum berupa angka dalam batas', async () => {
  const component = { name: ' Kuis ', weight: 12.5, maxScore: 100 };
  assert.equal((await validate(CategoryDto, component)).name, 'Kuis');
  await rejectsEmpty(CategoryDto, component, Object.keys(component));
  for (const type of [CategoryDto, CategoryPatchDto]) {
    for (const invalid of [{ weight: '12abc' }, { weight: 0 }, { weight: 101 }, { maxScore: 'abc' }, { maxScore: 0 }, { maxScore: 1001 }]) {
      await assert.rejects(validate(type, { ...component, ...invalid }), BadRequestException);
    }
  }
});
