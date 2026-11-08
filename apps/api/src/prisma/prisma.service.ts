import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { env } from '../config/env';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Klien database untuk operasi sekolah. Terhubung sebagai role `eduattend_app` (RLS BERLAKU).
 * Semua akses data tenant HARUS lewat forTenant() agar app.tenant_id terpasang di transaksi.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super({ datasources: { db: { url: env.databaseUrl } } });
  }
  async onModuleInit() { await this.$connect(); }
  async onModuleDestroy() { await this.$disconnect(); }

  forTenant<T>(tenantId: string, fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    if (!UUID_RE.test(tenantId)) throw new Error('tenantId tidak valid');
    return this.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
        return fn(tx);
      },
      { timeout: 20_000, maxWait: 5_000 },
    );
  }
}

/**
 * Klien dengan role `eduattend_system` (BYPASS RLS). HANYA untuk: login (mencari pengguna lewat email),
 * pemuatan sesi, modul pengelola platform (tabel tenants/paket/langganan), webhook, dan pemindai antrean worker.
 * Jangan dipakai untuk membaca data akademik/siswa dari endpoint pengguna sekolah.
 */
@Injectable()
export class SystemPrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super({ datasources: { db: { url: env.databaseUrlSystem } } });
  }
  async onModuleInit() { await this.$connect(); }
  async onModuleDestroy() { await this.$disconnect(); }
}
