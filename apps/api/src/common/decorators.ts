import { createParamDecorator, ExecutionContext, ForbiddenException, SetMetadata } from '@nestjs/common';
import type { AuthUser, Role, TenantUser } from './types';

export const IS_PUBLIC = 'isPublic';
export const ROLES = 'roles';
export const Public = () => SetMetadata(IS_PUBLIC, true);
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

export const CurrentUser = createParamDecorator((_d: unknown, ctx: ExecutionContext): AuthUser => {
  return ctx.switchToHttp().getRequest().user;
});

/** Pengguna sekolah: menolak pengelola platform yang tidak punya tenant. */
export const TenantCtx = createParamDecorator((_d: unknown, ctx: ExecutionContext): TenantUser => {
  const u: AuthUser | undefined = ctx.switchToHttp().getRequest().user;
  if (!u || !u.tenantId) throw new ForbiddenException('Endpoint ini hanya untuk pengguna sekolah');
  return u as TenantUser;
});

export const ClientIp = createParamDecorator((_d: unknown, ctx: ExecutionContext): string | undefined => {
  return ctx.switchToHttp().getRequest().ip;
});
