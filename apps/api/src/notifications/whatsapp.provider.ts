import { Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { env } from '../config/env';

export interface WaMessage {
  to: string; // E.164, mis. +6281234567890
  text: string; // dipakai bila tidak ada template (hanya terkirim di dalam jendela layanan 24 jam WhatsApp)
  template?: { name: string; language: string; params: string[] };
  /** ID nomor WhatsApp pengirim (nomor sekolah). Kosong = nomor bawaan dari WA_PHONE_NUMBER_ID. */
  fromPhoneNumberId?: string;
}
export interface WaResult { messageId: string; raw?: unknown }

/** Galat pengiriman. retryable=true -> dicoba ulang dengan backoff; false -> gagal permanen. */
export class WaError extends Error {
  constructor(message: string, public retryable: boolean, public retryAfterMs?: number, public detail?: unknown) { super(message); }
}

/** Abstraksi penyedia WhatsApp: logika absensi tidak tahu penyedia mana yang dipakai. */
export abstract class WhatsAppProvider {
  abstract readonly name: string;
  abstract send(msg: WaMessage): Promise<WaResult>;
}
export const WHATSAPP_PROVIDER = 'WHATSAPP_PROVIDER';

/** Hanya untuk pengembangan: tidak mengirim apa pun, hanya mencatat log. Ditolak di produksi (lihat assertEnv). */
export class MockWhatsAppProvider extends WhatsAppProvider {
  readonly name = 'mock';
  private log = new Logger('WhatsAppMock');
  async send(msg: WaMessage): Promise<WaResult> {
    this.log.warn(`[MOCK] tidak benar-benar terkirim ke ${msg.to.slice(0, 6)}****: ${msg.text.slice(0, 60).replace(/\n/g, ' ')}…`);
    return { messageId: `mock-${randomUUID()}` };
  }
}

/** WhatsApp Business Cloud API (Meta). Dokumentasi: developers.facebook.com/docs/whatsapp/cloud-api/reference/messages */
export class MetaCloudProvider extends WhatsAppProvider {
  readonly name = 'meta';
  async send(msg: WaMessage): Promise<WaResult> {
    const { token, apiVersion } = env.wa;
    const phoneNumberId = msg.fromPhoneNumberId || env.wa.phoneNumberId;
    if (!phoneNumberId) throw new WaError('Nomor WhatsApp sekolah belum tersambung', false);
    const to = msg.to.replace(/^\+/, '');
    const body = msg.template
      ? {
          messaging_product: 'whatsapp', to, type: 'template',
          template: {
            name: msg.template.name, language: { code: env.wa.templateLanguage },
            components: [{ type: 'body', parameters: msg.template.params.map((text) => ({ type: 'text', text })) }],
          },
        }
      : { messaging_product: 'whatsapp', to, type: 'text', text: { body: msg.text, preview_url: false } };

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15_000);
    let res: Response;
    try {
      res = await fetch(`https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`, {
        method: 'POST', signal: ctrl.signal,
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch (e: any) {
      throw new WaError(`Jaringan: ${e?.name === 'AbortError' ? 'timeout' : e?.message ?? 'gagal'}`, true);
    } finally { clearTimeout(timer); }

    const json: any = await res.json().catch(() => ({}));
    if (res.ok && json?.messages?.[0]?.id) return { messageId: json.messages[0].id, raw: json };

    const retryAfter = Number(res.headers.get('retry-after'));
    const retryable = res.status === 429 || res.status >= 500;
    throw new WaError(`HTTP ${res.status}: ${json?.error?.message ?? 'galat tidak diketahui'}`, retryable, retryAfter > 0 ? retryAfter * 1000 : undefined, { status: res.status, code: json?.error?.code });
  }
}

export function createProvider(): WhatsAppProvider {
  return env.wa.provider === 'meta' ? new MetaCloudProvider() : new MockWhatsAppProvider();
}
