import { PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { trim } from '../common/trim';

export class CategoryDto {
  @Transform(trim) @IsString() @MinLength(1) @MaxLength(60) name: string;
  @IsOptional() @IsString() @MaxLength(20) kind?: string;
  @IsNumber() @Min(0.01) @Max(100) weight: number;
  @IsNumber() @Min(1) @Max(1000) maxScore: number;
}
export class CategoryPatchDto extends PartialType(CategoryDto, { skipNullProperties: false }) {}
