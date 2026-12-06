import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { normalizeIdPhone } from '../common/lib/phone';
import { SystemPrismaService } from '../prisma/prisma.service';
import type { RegistrationDto } from './public.controller';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // tanpa huruf/angka yang mirip

function refCode(): string {
  const d = new Date();
  const ymd = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
  let r = '';
  for (let i = 0; i < 5; i++) r += CODE_CHARS[randomInt(CODE_CHARS.length)];
  return `SBW-${ymd}-${r}`;
}
const clean = (s?: string | null) => { const t = s?.trim(); return t ? t : null; };

@Injectable()
export class PublicService {
  constructor(private sys: SystemPrismaService) {}

  async register(d: RegistrationDto, ip?: string, ua?: string) {
    // Kolom jebakan terisi = bot. Pura-pura berhasil agar bot tidak belajar, tanpa menyimpan apa pun.
    if (d.companyFax && d.companyFax.trim() !== '') return { refCode: refCode(), received: true };

    if (!d.consentData || !d.consentContact) throw new BadRequestException('Persetujuan pemrosesan data dan dihubungi wajib dicentang');
    const wa = normalizeIdPhone(d.picWhatsapp);
    if (!wa) throw new BadRequestException('Nomor WhatsApp PIC tidak valid. Gunakan format 08xxxxxxxxxx atau +628xxxxxxxxxx');
    const schoolWa = normalizeIdPhone(d.schoolPhone);
    if (!schoolWa) throw new BadRequestException('Nomor telepon/WhatsApp sekolah tidak valid. Gunakan format 08xxxxxxxxxx atau +628xxxxxxxxxx');
    const alt = d.picPhoneAlt ? normalizeIdPhone(d.picPhoneAlt) : null;
    if (d.picPhoneAlt && !alt) throw new BadRequestException('Nomor telepon alternatif tidak valid');
    const prin = d.principalPhone ? normalizeIdPhone(d.principalPhone) : null;
    if (d.principalPhone && !prin) throw new BadRequestException('Nomor kepala sekolah tidak valid');

    const email = d.picEmail.trim().toLowerCase();
    const since = new Date(Date.now() - 14 * 86400000);
    const dup = await this.sys.schoolRegistration.findFirst({
      where: { picEmail: { equals: email, mode: 'insensitive' }, status: { in: ['BARU', 'DIHUBUNGI', 'DEMO'] }, createdAt: { gte: since } },
      select: { id: true },
    });
    if (dup) throw new ConflictException('Pendaftaran dengan email ini sudah kami terima dan sedang diproses. Tunggu dihubungi, atau gunakan email PIC yang lain.');

    for (let attempt = 0; attempt < 5; attempt++) {
      const code = refCode();
      try {
        await this.sys.schoolRegistration.create({
          data: {
            refCode: code,
            schoolName: d.schoolName.trim(), npsn: clean(d.npsn), schoolLevel: d.schoolLevel, ownership: d.ownership, accreditation: d.accreditation ?? null,
            address: d.address.trim(), province: d.province.trim(), city: d.city.trim(), district: clean(d.district), postalCode: clean(d.postalCode),
            schoolPhone: schoolWa, schoolEmail: clean(d.schoolEmail)?.toLowerCase() ?? null, website: clean(d.website),
            picName: d.picName.trim(), picPosition: d.picPosition, picNip: clean(d.picNip), picEmail: email, picWhatsapp: wa, picPhoneAlt: alt,
            bestContactTime: d.bestContactTime ?? null, principalName: clean(d.principalName), principalPhone: prin,
            studentCount: d.studentCount, teacherCount: d.teacherCount, classCount: d.classCount, schoolDays: d.schoolDays,
            attendanceMethod: d.attendanceMethod, hasWaNumber: d.hasWaNumber, parentWaEstimate: d.parentWaEstimate ?? null,
            interestedFeatures: Array.from(new Set(d.interestedFeatures)), startTarget: d.startTarget, wantDemo: d.wantDemo,
            demoPreference: clean(d.demoPreference), notes: clean(d.notes), source: d.source ?? null,
            consentData: true, consentContact: true, ip: ip ?? null, userAgent: ua?.slice(0, 300) ?? null,
          },
        });
        return { refCode: code, received: true };
      } catch (e: any) {
        if (e?.code === 'P2002') continue; // bentrok kode referensi: coba kode lain
        throw e;
      }
    }
    throw new ConflictException('Gagal membuat nomor referensi. Silakan coba lagi.');
  }
}
