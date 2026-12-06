import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import type { Response } from 'express';
import { env } from '../config/env';
import { ClientIp, CurrentUser, Public, Roles } from '../common/decorators';
import type { AuthUser } from '../common/types';
import { AuthService } from './auth.service';

class LoginDto {
  @IsEmail() @MaxLength(200) email: string;
  @IsString() @MinLength(1) @MaxLength(200) password: string;
}
class ChangePasswordDto {
  @IsString() @MaxLength(200) currentPassword: string;
  @IsString() @MinLength(10) @MaxLength(128) newPassword: string;
}

@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  @Public()
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response, @ClientIp() ip?: string) {
    const { token, user } = await this.auth.login(dto.email, dto.password, ip);
    res.cookie(env.cookieName, token, {
      httpOnly: true, secure: env.cookieSecure, sameSite: 'lax', path: '/', maxAge: env.sessionHours * 3600_000,
    });
    return { user };
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(env.cookieName, { httpOnly: true, secure: env.cookieSecure, sameSite: 'lax', path: '/' });
  }

  /** Super admin masuk ke mode dukungan untuk mengelola satu sekolah (CRUD siswa, kelas, guru, jadwal, dst.). */
  @Roles('PLATFORM_ADMIN')
  @Post('support/:tenantId')
  @HttpCode(200)
  async support(@CurrentUser() user: AuthUser, @Param('tenantId', ParseUUIDPipe) tenantId: string, @Res({ passthrough: true }) res: Response, @ClientIp() ip?: string) {
    const token = await this.auth.startSupport(user, tenantId, ip);
    res.cookie(env.cookieName, token, { httpOnly: true, secure: env.cookieSecure, sameSite: 'lax', path: '/', maxAge: 2 * 3600_000 });
    return { ok: true };
  }

  @Post('support-exit')
  @HttpCode(200)
  async supportExit(@CurrentUser() user: AuthUser, @Res({ passthrough: true }) res: Response, @ClientIp() ip?: string) {
    const token = await this.auth.exitSupport(user, ip);
    res.cookie(env.cookieName, token, { httpOnly: true, secure: env.cookieSecure, sameSite: 'lax', path: '/', maxAge: env.sessionHours * 3600_000 });
    return { ok: true };
  }

  @Roles('PLATFORM_ADMIN', 'ADMIN', 'KEPSEK', 'GURU')
  @Get('me')
  me(@CurrentUser() user: AuthUser) { return this.auth.me(user); }

  @Roles('PLATFORM_ADMIN', 'ADMIN', 'KEPSEK', 'GURU')
  @Post('change-password')
  @HttpCode(204)
  async change(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto, @ClientIp() ip?: string) {
    await this.auth.changePassword(user, dto.currentPassword, dto.newPassword, ip);
  }
}
