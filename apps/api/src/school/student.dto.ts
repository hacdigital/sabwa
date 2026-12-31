import { PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsBoolean, IsIn, IsInt, IsObject, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength, ValidateIf, ValidateNested } from 'class-validator';
import { trim } from '../common/trim';

export class ContactDto {
  @Transform(trim) @IsString() @MinLength(2) @MaxLength(120) name: string;
  @Transform(trim) @IsString() @MinLength(1) @MaxLength(40) relation: string;
  @Transform(trim) @IsString() @MinLength(1) @MaxLength(30) phone: string;
  @IsOptional() @IsBoolean() isPrimary?: boolean;
}

export class ContactPatchDto extends PartialType(ContactDto, { skipNullProperties: false }) {}

class StudentFieldsDto {
  @Transform(trim) @IsString() @MinLength(2) @MaxLength(150) fullName: string;
  @Transform(trim) @IsString() @MinLength(1) @MaxLength(30) nis: string;
  @Transform(trim) @IsString() @MinLength(1) @MaxLength(30) nisn: string;
  @IsIn(['L', 'P']) gender: 'L' | 'P';
  @IsInt() @Min(1990) @Max(2100) entryYear: number;
  @IsUUID() classId: string;
}

export class StudentDto extends StudentFieldsDto {
  @IsArray() @ArrayMinSize(1) @IsObject({ each: true }) @ValidateNested({ each: true }) @Type(() => ContactDto)
  contacts: ContactDto[];
}

// PATCH boleh melewatkan kolom yang tidak diubah, tetapi tidak boleh menghapus nilainya.
export class StudentPatchDto extends PartialType(StudentFieldsDto, { skipNullProperties: false }) {
  @ValidateIf((_, value) => value !== undefined) @IsIn(['AKTIF', 'LULUS', 'PINDAH', 'NONAKTIF'])
  status?: 'AKTIF' | 'LULUS' | 'PINDAH' | 'NONAKTIF';
}

export class VerifyDto { @IsBoolean() verified: boolean; @IsBoolean() waConsent: boolean; }
export class MoveDto { @IsUUID() classId: string; }
