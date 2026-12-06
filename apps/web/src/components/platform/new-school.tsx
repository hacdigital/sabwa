'use client';
import { useEffect, useState } from 'react';
import { ApiError, post } from '@/lib/api';
import { Field, Modal, SecretDialog, useToast } from '@/components/ui';

export const slugify = (n: string) => n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50);

export function NewSchoolModal({ open, onClose, onDone, preset }: { open: boolean; onClose: () => void; onDone: () => void; preset?: Record<string, string> }) {
  const toast = useToast();
  const [f, setF] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [secret, setSecret] = useState<{ label: string; value: string }[] | null>(null);
  useEffect(() => { if (open) setF(preset ?? {}); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const submit = async () => {
    setBusy(true);
    try {
      const r = await post('/platform/tenants', { name: f.name, slug: f.slug || slugify(f.name ?? ''), adminName: f.adminName, adminEmail: f.adminEmail, npsn: f.npsn || undefined, address: f.address || undefined, phone: f.phone || undefined, registrationId: f.registrationId || undefined });
      setSecret([{ label: 'Sekolah', value: f.name }, { label: 'Email admin', value: r.admin.email }, { label: 'Kata sandi sementara', value: r.admin.temporaryPassword }]);
      onClose(); onDone();
    } catch (e) { toast(e instanceof ApiError ? e.message : 'Gagal membuat sekolah', 'error'); } finally { setBusy(false); }
  };
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));
  return (
    <>
      <Modal open={open} title="Tambah sekolah" onClose={onClose}>
        <div className="space-y-4">
          <p className="text-sm text-muted rounded-2xl bg-brand-soft p-3">Sekolah dibuat dalam keadaan <b>belum aktif</b>. Akunnya baru bisa dipakai setelah Anda menekan <b>Aktifkan</b> (setelah pembayaran).</p>
          <Field label="Nama sekolah"><input className="input" value={f.name ?? ''} onChange={(e) => setF((p) => ({ ...p, name: e.target.value, slug: slugify(e.target.value) }))} /></Field>
          <Field label="Slug" hint="Huruf kecil, angka, tanda hubung. Dibuat otomatis."><input className="input" value={f.slug ?? ''} onChange={(e) => set('slug', e.target.value)} /></Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Nama admin sekolah"><input className="input" value={f.adminName ?? ''} onChange={(e) => set('adminName', e.target.value)} /></Field>
            <Field label="Email admin"><input className="input" type="email" value={f.adminEmail ?? ''} onChange={(e) => set('adminEmail', e.target.value)} /></Field>
            <Field label="NPSN"><input className="input" value={f.npsn ?? ''} onChange={(e) => set('npsn', e.target.value)} /></Field>
            <Field label="Nomor telepon/WhatsApp sekolah" hint="Disambungkan ke WhatsApp setelah sekolah diaktifkan."><input className="input" inputMode="tel" value={f.phone ?? ''} onChange={(e) => set('phone', e.target.value)} /></Field>
          </div>
          <Field label="Alamat"><input className="input" value={f.address ?? ''} onChange={(e) => set('address', e.target.value)} /></Field>
          <div className="text-right"><button className="btn-primary" disabled={busy || !f.name || !f.adminName || !f.adminEmail} onClick={submit}>{busy ? 'Membuat…' : 'Buat sekolah'}</button></div>
        </div>
      </Modal>
      <SecretDialog open={!!secret} title="Sekolah dibuat" rows={secret ?? []} onClose={() => setSecret(null)} />
    </>
  );
}

