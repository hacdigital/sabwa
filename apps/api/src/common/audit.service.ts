import { Injectable } from '@nestjs/common';
import { SystemPrismaService } from '../prisma/prisma.service';
import type { Tx } from './types';

const SENSITIVE = /pass|token|secret|hash|authorization|cookie/i;

export function sanitizeAudit(data: unknown, depth = 0): unknown {
  if (data === null || data === undefined) return data;
  if (depth > 4) return '[dipotong]';
  if (Array.isArray(data)) return data.slice(0, 50).map((d) => sanitizeAudit(d, depth + 1));
  if (data instanceof Date) return data.toISOString();
  if (typeof data === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(data as Record<string, unknown>)) out[k] = SENSITIVE.test(k) ? '[disembunyikan]' : sanitizeAudit(v, depth + 1);
    return out;
  }
  if (typeof data === 'string' && data.length > 500) return data.slice(0, 500) + '…';
  return data;
}

@Injectable()
export class AuditService {
  constructor(private sys: SystemPrismaService) {}

  /** Mencatat audit di dalam transaksi tenant yang sama dengan perubahan datanya (atomik). */
  async log(tx: Tx, p: { tenantId: string; actorId?: string | null; action: string; entity: string; entityId?: string; data?: unknown; ip?: string }) {
    await tx.auditLog.create({
      data: {
        tenantId: p.tenantId, actorId: p.actorId ?? null, action: p.action, entity: p.entity,
        entityId: p.entityId, ip: p.ip, data: sanitizeAudit(p.data) as any,
      },
    });
  }

  /** Audit tingkat platform (tanpa tenant atau lintas tenant). */
  async logSystem(p: { tenantId?: string | null; actorId?: string | null; action: string; entity: string; entityId?: string; data?: unknown; ip?: string }) {
    await this.sys.auditLog.create({
      data: {
        tenantId: p.tenantId ?? null, actorId: p.actorId ?? null, action: p.action, entity: p.entity,
        entityId: p.entityId, ip: p.ip, data: sanitizeAudit(p.data) as any,
      },
    });
  }
}
