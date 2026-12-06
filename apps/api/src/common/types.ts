import type { Prisma } from '@prisma/client';

export type Role = 'PLATFORM_ADMIN' | 'ADMIN' | 'KEPSEK' | 'GURU' | 'SISWA';
export type Tx = Prisma.TransactionClient;

export interface AuthUser {
  id: string;
  tenantId: string | null;
  role: Role;
  fullName: string;
  email: string;
  teacherId: string | null;
  mustChangePassword: boolean;
  /** true bila super admin sedang mengelola sekolah (mode dukungan): bertindak sebagai ADMIN sekolah itu. */
  support?: boolean;
}

/** Pengguna sekolah (tenantId pasti ada). */
export interface TenantUser extends AuthUser { tenantId: string }
