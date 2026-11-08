import { BadRequestException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AuditService } from '../common/audit.service';
import { passwordProblem } from '../common/lib/password';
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
      if (!t?.isActive) throw new ForbiddenException('Sekolah dinonaktifkan');
      const sub = await this.sys.subscription.findFirst({ where: { tenantId: u.tenantId }, orderBy: { createdAt: 'desc' } });
      if (!sub || ['SUSPENDED', 'EXPIRED', 'CANCELLED'].includes(sub.status)) throw new ForbiddenException('Langganan sekolah tidak aktif. Hubungi pengelola layanan.');
    }
    await this.sys.user.update({ where: { id: u.id }, data: { lastLoginAt: new Date() } });
    await this.audit.logSystem({ tenantId: u.tenantId, actorId: u.id, action: 'LOGIN', entity: 'user', entityId: u.id, ip });
    const token = await this.jwt.signAsync({ sub: u.id });
    return {
      token,
      user: { id: u.id, tenantId: u.tenantId, role: u.role as AuthUser['role'], fullName: u.fullName, email: u.email, teacherId: u.teacher?.id ?? null, mustChangePassword: u.mustChangePassword },
    };
  }

  /** Profil sesi untuk frontend: identitas, sekolah, dan penugasan wali kelas. */
  async me(user: AuthUser) {
    if (!user.tenantId) return { user, school: null, homeroom: null };
    return this.prisma.forTenant(user.tenantId, async (tx) => {
      const tenant = await tx.tenant.findUnique({ where: { id: user.tenantId! }, select: { name: true, timezone: true } });
      let homeroom: { classId: string; className: string } | null = null;
      if (user.teacherId) {
        const h = await tx.homeroomAssignment.findFirst({ where: { teacherId: user.teacherId, validTo: null }, include: { class: { select: { name: true } } } });
        if (h) homeroom = { classId: h.classId, className: h.class.name };
      }
      return { user, school: tenant, homeroom };
    });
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
