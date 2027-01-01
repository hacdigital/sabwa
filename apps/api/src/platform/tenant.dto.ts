import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { trim } from '../common/trim';

class TenantProfileDto {
  @Transform(trim) @IsString() @MinLength(3) @MaxLength(150) name: string;
  @Transform(trim) @IsString() @MinLength(1) @MaxLength(20) npsn: string;
  @Transform(trim) @IsString() @MinLength(1) @MaxLength(300) address: string;
  @Transform(trim) @IsString() @MinLength(1) @MaxLength(30) phone: string;
}
export class TenantDto extends TenantProfileDto {
  @Matches(/^[a-z0-9][a-z0-9-]{1,62}$/, { message: 'Slug hanya huruf kecil, angka, dan tanda hubung' }) slug: string;
  @Transform(trim) @IsString() @MinLength(2) @MaxLength(120) adminName: string;
  @Transform(trim) @IsEmail() adminEmail: string;
  @IsOptional() @IsUUID() registrationId?: string;
}
export class TenantPatchDto extends TenantProfileDto {
  @IsUUID() adminId: string;
  @ValidateIf((_, v) => v !== undefined) @Transform(trim) @IsString() @MinLength(2) @MaxLength(120) adminName?: string;
  @ValidateIf((_, v) => v !== undefined) @Transform(trim) @IsEmail() adminEmail?: string;
}
