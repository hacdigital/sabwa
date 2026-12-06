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

    let payload: { sub: string; imp?: string };
    try { payload = await this.jwt.verifyAsync(token); } catch { throw new UnauthorizedException('Sesi tidak valid atau kedaluwarsa'); }

    req.user = await this.loadUser(payload.sub, payload.imp);
    return true;
  }

  /** Memuat ulang pengguna dari database agar penonaktifan akun/sekolah langsung berlaku. `imp` = mode dukungan super admin. */
  private async loadUser(id: string, imp?: string): Promise<AuthUser> {
    const key = imp ? `${id}:${imp}` : id;
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.user;

    const u = await this.sys.user.findUnique({ where: { id }, include: { teacher: { select: { id: true } } } });
    if (!u || !u.isActive || u.deletedAt || u.role === 'SISWA') throw new UnauthorizedException('Akun tidak aktif');

    let user: AuthUser;
    if (imp) {
      // Mode dukungan: HANYA super admin. Bertindak sebagai ADMIN sekolah `imp` (boleh untuk sekolah yang belum/tidak aktif).
      if (u.role !== 'PLATFORM_ADMIN') throw new UnauthorizedException('Sesi tidak valid');
      const t = await this.sys.tenant.findUnique({ where: { id: imp } });
      if (!t) throw new UnauthorizedException('Sekolah tidak ditemukan');
      user = { id: u.id, tenantId: t.id, role: 'ADMIN', fullName: u.fullName, email: u.email, teacherId: null, mustChangePassword: false, support: true };
    } else {
      if (u.tenantId) {
        // Satu-satunya syarat akses sekolah: akun sekolah aktif. Jatuh tempo TIDAK memblokir; hanya super admin yang menonaktifkan.
        const t = await this.sys.tenant.findUnique({ where: { id: u.tenantId } });
        if (!t || !t.isActive) throw new ForbiddenException('Sekolah dinonaktifkan');
      }
      user = {
        id: u.id, tenantId: u.tenantId, role: u.role as Role, fullName: u.fullName, email: u.email,
        teacherId: u.teacher?.id ?? null, mustChangePassword: u.mustChangePassword,
      };
    }
    this.cache.set(key, { user, at: Date.now() });
    if (this.cache.size > 5000) this.cache.clear();
    return user;
  }

  invalidate(id: string) { for (const k of [...this.cache.keys()]) if (k === id || k.startsWith(id + ':')) this.cache.delete(k); }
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
