import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { assertEnv, env } from '../config/env';
import { DeliveryService } from '../notifications/delivery.service';
import { SubscriptionLifecycle } from '../platform/lifecycle.service';
import { WorkerModule } from './worker.module';

/** Proses worker: memindai antrean notifikasi dan mengirim pesan yang jatuh tempo. Jalankan minimal satu instans di produksi. */
async function main() {
  assertEnv();
  const log = new Logger('Worker');
  const app = await NestFactory.createApplicationContext(WorkerModule);
  app.enableShutdownHooks();
  const delivery = app.get(DeliveryService);
  const lifecycle = app.get(SubscriptionLifecycle);
  let lastLifecycle = 0;
  let stopping = false;
  const stop = () => { stopping = true; };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
  log.log(`Worker aktif (poll ${env.worker.pollMs} ms, penyedia WhatsApp: ${env.wa.provider})`);

  while (!stopping) {
    try {
      if (Date.now() - lastLifecycle > 10 * 60_000) { await lifecycle.run(); lastLifecycle = Date.now(); }
      const n = await delivery.tick();
      if (n > 0) log.log(`${n} notifikasi diproses`);
    } catch (e: any) { log.error(`Siklus gagal: ${e?.message}`); }
    // tidur dalam potongan kecil agar SIGTERM cepat direspons
    for (let waited = 0; waited < env.worker.pollMs && !stopping; waited += 500) await new Promise((r) => setTimeout(r, 500));
  }
  await app.close();
  log.log('Worker berhenti dengan rapi');
}
main();
