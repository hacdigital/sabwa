import { env } from '../config/env';
import { BadRequestException, ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AuditService } from '../common/audit.service';
import { passwordProblem } from '../common/lib/password';
import { billingState } from '../common/lib/service-period';
import { JwtAuthGuard } from '../common/guards';
import type { AuthUser } from '../common/types';
import { PrismaService, SystemPrismaService } from '../prisma/prisma.service';
import { TenantAccess } from '../common/tenant-access.service';

// Hash tiruan agar waktu respons sama untuk email yang tidak ada (mencegah enumerasi akun).
const DUMMY_HASH = bcrypt.hashSync('tidak-dipakai', 12);

@Injectable()
export class AuthService {
  constructor(
    private sys: SystemPrismaService,
    private prisma: PrismaService,
    private jwt: JwtService,
    private audit: AuditService,
    private access: TenantAccess,
    private guard: JwtAuthGuard,
  ) {}

  async login(email: string, password: string, ip?: string): Promise<{ token: string; user: AuthUser }> {
    const u = await this.sys.user.findFirst({
      where: { email: { equals: email.trim(), mode: 'insensitive' } },
      include: { teacher: { select: { id: true } } },
    });
    const ok = await bcrypt.compare(password, u?.passwordHash ?? DUMMY_HASH);
    if (!u || !ok || !u.isActive || u.deletedAt) {
      await this.audit.logSystem({ tenantId: u?.tenantId, actorId: u?.id, action: 'LOGIN_FAILED', entity: 'user', entityId: u?.id, data: { email: email.slice(0, 120) }, ip });
      throw new UnauthorizedException('Email atau kata sandi salah');
    }
    if (u.role === 'SISWA') throw new ForbiddenException('Akun siswa belum memiliki akses masuk');
    if (u.tenantId) {
      const t = await this.sys.tenant.findUnique({ where: { id: u.tenantId } });
      if (!t?.isActive) {
        const everActive = (await this.sys.servicePeriod.count({ where: { tenantId: u.tenantId } })) > 0;
        throw new ForbiddenException(everActive
          ? `Layanan sekolah Anda sedang dinonaktifkan. Hubungi pengelola ${env.appName}.`
          : `Akun sekolah Anda belum diaktifkan. Pengelola ${env.appName} akan mengaktifkannya setelah pembayaran dikonfirmasi.`);
      }
    }
    await this.sys.user.update({ where: { id: u.id }, data: { lastLoginAt: new Date() } });
    await this.audit.logSystem({ tenantId: u.tenantId, actorId: u.id, action: 'LOGIN', entity: 'user', entityId: u.id, ip });
    const token = await this.jwt.signAsync({ sub: u.id });
    return {
      token,
      user: { id: u.id, tenantId: u.tenantId, role: u.role as AuthUser['role'], fullName: u.fullName, email: u.email, teacherId: u.teacher?.id ?? null, mustChangePassword: u.mustChangePassword },
    };
  }

  /** Profil sesi untuk frontend: identitas, sekolah, penugasan wali kelas, dan (untuk admin/kepsek) pengingat masa layanan. */
  async me(user: AuthUser) {
    if (!user.tenantId) return { user, school: null, homeroom: null, service: null };
    const { tenant, homeroom } = await this.prisma.forTenant(user.tenantId, async (tx) => {
      const tenant = await tx.tenant.findUnique({ where: { id: user.tenantId! }, select: { name: true, timezone: true } });
      let homeroom: { classId: string; className: string } | null = null;
      if (user.teacherId) {
        const h = await tx.homeroomAssignment.findFirst({ where: { teacherId: user.teacherId, validTo: null }, include: { class: { select: { name: true } } } });
        if (h) homeroom = { classId: h.classId, className: h.class.name };
      }
      return { tenant, homeroom };
    });
    let service: { endsAt: Date; daysLeft: number; state: string; level: string } | null = null;
    if (user.role === 'ADMIN' || user.role === 'KEPSEK') {
      const latest = await this.sys.servicePeriod.findFirst({ where: { tenantId: user.tenantId }, orderBy: { endsAt: 'desc' }, select: { endsAt: true } });
      if (latest) {
        const b = billingState({ isActive: true, hasPeriod: true, endsAt: latest.endsAt });
        if (b.level !== 'ok') service = { endsAt: latest.endsAt, daysLeft: b.daysLeft ?? 0, state: b.state, level: b.level };
      }
    }
    return { user, school: tenant, homeroom, service };
  }

  /** Mode dukungan: super admin mengelola sekolah sebagai ADMIN sekolah tersebut (maks. 2 jam). */
  async startSupport(user: AuthUser, tenantId: string, ip?: string): Promise<string> {
    const t = await this.sys.tenant.findUnique({ where: { id: tenantId }, select: { id: true, name: true } });
    if (!t) throw new NotFoundException('Sekolah tidak ditemukan');
    await this.audit.logSystem({ tenantId, actorId: user.id, action: 'START_SUPPORT_SESSION', entity: 'tenant', entityId: tenantId, ip });
    return this.jwt.signAsync({ sub: user.id, imp: tenantId }, { expiresIn: '2h' });
  }

  async exitSupport(user: AuthUser, ip?: string): Promise<string> {
    if (!user.support) throw new ForbiddenException('Bukan sesi dukungan');
    await this.audit.logSystem({ tenantId: user.tenantId, actorId: user.id, action: 'END_SUPPORT_SESSION', entity: 'tenant', entityId: user.tenantId ?? undefined, ip });
    return this.jwt.signAsync({ sub: user.id });
  }

  async changePassword(user: AuthUser, current: string, next: string, ip?: string) {
    const problem = passwordProblem(next);
    if (problem) throw new BadRequestException(problem);
    const u = await this.sys.user.findUnique({ where: { id: user.id } });
    if (!u || !(await bcrypt.compare(current, u.passwordHash))) throw new UnauthorizedException('Kata sandi saat ini salah');
    if (current === next) throw new BadRequestException('Kata sandi baru harus berbeda');
    await this.sys.user.update({ where: { id: u.id }, data: { passwordHash: await bcrypt.hash(next, 12), mustChangePassword: false } });
    this.guard.invalidate(u.id);
    await this.audit.logSystem({ tenantId: u.tenantId, actorId: u.id, action: 'PASSWORD_CHANGED', entity: 'user', entityId: u.id, ip });
  }
}
