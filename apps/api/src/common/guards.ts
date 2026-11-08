import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { env } from '../config/env';
import { SystemPrismaService } from '../prisma/prisma.service';
import { IS_PUBLIC, ROLES } from './decorators';
import type { AuthUser, Role } from './types';

interface Cached { user: AuthUser; at: number }
const CACHE_MS = 10_000;

@Injectable()
export class JwtAuthGuard implements CanActivate {
  private cache = new Map<string, Cached>();
  constructor(private reflector: Reflector, private jwt: JwtService, private sys: SystemPrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()])) return true;
    const req = ctx.switchToHttp().getRequest();
    const bearer = typeof req.headers.authorization === 'string' && req.headers.authorization.startsWith('Bearer ')
      ? req.headers.authorization.slice(7) : undefined;
    const token: string | undefined = req.cookies?.[env.cookieName] ?? bearer;
    if (!token) throw new UnauthorizedException('Silakan masuk terlebih dahulu');

    let payload: { sub: string };
    try { payload = await this.jwt.verifyAsync(token); } catch { throw new UnauthorizedException('Sesi tidak valid atau kedaluwarsa'); }

    req.user = await this.loadUser(payload.sub);
    return true;
  }

  /** Memuat ulang pengguna dari database agar penonaktifan akun/sekolah langsung berlaku. */
  private async loadUser(id: string): Promise<AuthUser> {
    const hit = this.cache.get(id);
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.user;

    const u = await this.sys.user.findUnique({ where: { id }, include: { teacher: { select: { id: true } } } });
    if (!u || !u.isActive || u.deletedAt || u.role === 'SISWA') throw new UnauthorizedException('Akun tidak aktif');
    if (u.tenantId) {
      const t = await this.sys.tenant.findUnique({ where: { id: u.tenantId } });
      if (!t || !t.isActive) throw new ForbiddenException('Sekolah dinonaktifkan');
      const sub = await this.sys.subscription.findFirst({ where: { tenantId: u.tenantId }, orderBy: { createdAt: 'desc' } });
      if (!sub || ['SUSPENDED', 'EXPIRED', 'CANCELLED'].includes(sub.status)) {
        throw new ForbiddenException('Langganan sekolah tidak aktif. Hubungi pengelola layanan.');
      }
    }
    const user: AuthUser = {
      id: u.id, tenantId: u.tenantId, role: u.role as Role, fullName: u.fullName, email: u.email,
      teacherId: u.teacher?.id ?? null, mustChangePassword: u.mustChangePassword,
    };
    this.cache.set(id, { user, at: Date.now() });
    if (this.cache.size > 5000) this.cache.clear();
    return user;
  }

  invalidate(id: string) { this.cache.delete(id); }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}
  canActivate(ctx: ExecutionContext): boolean {
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()])) return true;
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES, [ctx.getHandler(), ctx.getClass()]);
    const user: AuthUser | undefined = ctx.switchToHttp().getRequest().user;
    if (!user) throw new UnauthorizedException();
    // Tanpa @Roles(): semua pengguna sekolah boleh, pengelola platform tidak.
    if (!roles || roles.length === 0) {
      if (user.role === 'PLATFORM_ADMIN') throw new ForbiddenException('Tidak punya akses');
      return true;
    }
    if (!roles.includes(user.role)) throw new ForbiddenException('Anda tidak punya akses ke fitur ini');
    return true;
  }
}

/**
 * Perlindungan CSRF untuk autentikasi berbasis cookie: permintaan yang mengubah data wajib berasal dari
 * Origin/Referer yang sama dengan aplikasi web. (Cookie juga SameSite=Lax.)
 */
@Injectable()
export class OriginGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest();
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return true;
    if (req.path?.startsWith('/webhooks/')) return true; // diverifikasi dengan tanda tangan HMAC
    if (typeof req.headers.authorization === 'string') return true; // klien API tanpa cookie
    const origin: string | undefined = req.headers.origin ?? (req.headers.referer ? new URL(req.headers.referer).origin : undefined);
    if (!origin || origin !== new URL(env.webOrigin).origin) throw new ForbiddenException('Asal permintaan tidak diizinkan');
    return true;
  }
}
