import { PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { trim } from '../common/trim';

export class TeacherDto {
  @Transform(trim) @IsString() @MinLength(2) @MaxLength(120) fullName: string;
  @Transform(trim) @IsEmail() @MaxLength(200) email: string;
  @IsOptional() @IsString() @MaxLength(30) nip?: string;
  @IsOptional() @IsString() @MaxLength(30) phone?: string;
}
export class TeacherPatchDto extends PartialType(TeacherDto, { skipNullProperties: false }) {}
