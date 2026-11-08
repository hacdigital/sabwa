import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsNumber, IsOptional, IsString, IsUUID, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { Roles, TenantCtx } from '../common/decorators';
import type { TenantUser } from '../common/types';
import { GradesService } from './grades.service';

class CategoryDto {
  @IsString() @MaxLength(60) name: string;
  @IsOptional() @IsString() @MaxLength(20) kind?: string;
  @IsNumber() @Min(0.01) @Max(100) weight: number;
  @IsOptional() @IsNumber() @Min(1) @Max(1000) maxScore?: number;
}
class CategoryPatchDto {
  @IsOptional() @IsString() @MaxLength(60) name?: string;
  @IsOptional() @IsString() @MaxLength(20) kind?: string;
  @IsOptional() @IsNumber() @Min(0.01) @Max(100) weight?: number;
  @IsOptional() @IsNumber() @Min(1) @Max(1000) maxScore?: number;
}
class ScoreDto { @IsUUID() studentId: string; @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) score: number | null; @IsOptional() @IsString() @MaxLength(200) note?: string; }
class ScoresDto { @IsArray() @ArrayMaxSize(200) @ValidateNested({ each: true }) @Type(() => ScoreDto) scores: ScoreDto[]; }

@Controller('grades')
export class GradesController {
  constructor(private s: GradesService) {}

  @Roles('GURU', 'ADMIN', 'KEPSEK') @Get('assignments/:id') sheet(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string) { return this.s.sheet(u, id); }
  @Roles('GURU') @Post('assignments/:id/categories') create(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: CategoryDto) { return this.s.createCategory(u, id, d); }
  @Roles('GURU') @Patch('categories/:id') update(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: CategoryPatchDto) { return this.s.updateCategory(u, id, d); }
  @Roles('GURU') @Delete('categories/:id') remove(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string) { return this.s.deleteCategory(u, id); }
  @Roles('GURU') @Put('categories/:id/scores') save(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string, @Body() d: ScoresDto) { return this.s.saveScores(u, id, d.scores); }
  @Roles('GURU', 'ADMIN', 'KEPSEK') @Get('categories/:id/history') history(@TenantCtx() u: TenantUser, @Param('id', ParseUUIDPipe) id: string, @Query('studentId', ParseUUIDPipe) studentId: string) { return this.s.history(u, id, studentId); }
}
