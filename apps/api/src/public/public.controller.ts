import { Body, Controller, Headers, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ArrayMaxSize, IsArray, IsBoolean, IsEmail, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength,
} from 'class-validator';
import { ClientIp, Public } from '../common/decorators';
import { PublicService } from './public.service';

export const LEVELS = ['SD_MI', 'SMP_MTS', 'SMA_MA', 'SMK', 'PONDOK', 'LAINNYA'];
export const POSITIONS = ['KEPALA_SEKOLAH', 'WAKIL_KEPALA', 'OPERATOR', 'GURU', 'TATA_USAHA', 'YAYASAN', 'LAINNYA'];
export const METHODS = ['KERTAS', 'EXCEL', 'FINGERPRINT', 'APLIKASI_LAIN', 'BELUM_ADA'];
export const FEATURES = ['ABSENSI_HARIAN', 'ABSENSI_MAPEL', 'ABSENSI_GURU', 'NILAI', 'WHATSAPP', 'LAPORAN', 'JADWAL', 'IMPOR_DATA'];

/** Semua teks bebas dibatasi panjangnya; bidang tak dikenal ditolak oleh ValidationPipe global (forbidNonWhitelisted). */
export class RegistrationDto {
  // Sekolah
  @IsString() @MinLength(3) @MaxLength(150) schoolName: string;
  @IsOptional() @Matches(/^\d{8}$/, { message: 'NPSN terdiri dari 8 angka' }) npsn?: string;
  @IsIn(LEVELS) schoolLevel: string;
  @IsIn(['NEGERI', 'SWASTA']) ownership: string;
  @IsOptional() @IsIn(['A', 'B', 'C', 'BELUM']) accreditation?: string;
  @IsString() @MinLength(10) @MaxLength(300) address: string;
  @IsString() @MinLength(3) @MaxLength(60) province: string;
  @IsString() @MinLength(2) @MaxLength(80) city: string;
  @IsOptional() @IsString() @MaxLength(80) district?: string;
  @IsOptional() @Matches(/^\d{5}$/, { message: 'Kode pos terdiri dari 5 angka' }) postalCode?: string;
  @IsString() @MinLength(8, { message: 'Nomor telepon/WhatsApp sekolah wajib diisi' }) @MaxLength(30) schoolPhone: string;
  @IsOptional() @IsEmail() @MaxLength(150) schoolEmail?: string;
  @IsOptional() @IsString() @MaxLength(150) website?: string;
  // PIC
  @IsString() @MinLength(3) @MaxLength(120) picName: string;
  @IsIn(POSITIONS) picPosition: string;
  @IsOptional() @IsString() @MaxLength(30) picNip?: string;
  @IsEmail() @MaxLength(150) picEmail: string;
  @IsString() @MinLength(8) @MaxLength(20) picWhatsapp: string;
  @IsOptional() @IsString() @MaxLength(20) picPhoneAlt?: string;
  @IsOptional() @IsIn(['PAGI', 'SIANG', 'SORE', 'KAPAN_SAJA']) bestContactTime?: string;
  @IsOptional() @IsString() @MaxLength(120) principalName?: string;
  @IsOptional() @IsString() @MaxLength(20) principalPhone?: string;
  // Kebutuhan
  @IsInt() @Min(1) @Max(100000) studentCount: number;
  @IsInt() @Min(1) @Max(10000) teacherCount: number;
  @IsInt() @Min(1) @Max(1000) classCount: number;
  @IsIn([5, 6]) schoolDays: number;
  @IsIn(METHODS) attendanceMethod: string;
  @IsIn(['SUDAH', 'RENCANA', 'BELUM', 'TIDAK_TAHU']) hasWaNumber: string;
  @IsOptional() @IsIn(['LT25', '25_50', '50_75', 'GT75', 'TIDAK_TAHU']) parentWaEstimate?: string;
  @IsArray() @ArrayMaxSize(10) @IsIn(FEATURES, { each: true }) interestedFeatures: string[];
  @IsIn(['SEGERA', '1_BULAN', 'SEMESTER_DEPAN', 'TAHUN_AJARAN_BARU', 'MASIH_MENJAJAKI']) startTarget: string;
  @IsBoolean() wantDemo: boolean;
  @IsOptional() @IsString() @MaxLength(150) demoPreference?: string;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
  @IsOptional() @IsIn(['INSTAGRAM', 'REKOMENDASI', 'GOOGLE', 'WHATSAPP', 'LAINNYA']) source?: string;
  // Persetujuan
  @IsBoolean() consentData: boolean;
  @IsBoolean() consentContact: boolean;
  /** Jebakan bot: manusia tidak melihat kolom ini. */
  @IsOptional() @IsString() @MaxLength(200) companyFax?: string;
}

@Public()
@Controller('public')
export class PublicController {
  constructor(private s: PublicService) {}

  // 6 pendaftaran per jam per alamat IP
  @Throttle({ default: { limit: 6, ttl: 3_600_000 } })
  @HttpCode(201)
  @Post('registrations')
  register(@Body() d: RegistrationDto, @ClientIp() ip: string | undefined, @Headers('user-agent') ua?: string) {
    return this.s.register(d, ip, ua);
  }
}
