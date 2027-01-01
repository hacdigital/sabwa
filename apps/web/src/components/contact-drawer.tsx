'use client';
import { useState } from 'react';
import { patch, post } from '@/lib/api';
import { FormDrawer, FormSection } from './form-drawer';
import { Field } from './ui';

export type ContactDraft = { name: string; relation: string; phone: string; isPrimary: boolean };
export const emptyContact: ContactDraft = { name: '', relation: '', phone: '', isPrimary: true };

export function checkContactPhone(value: string) {
  if (!/^\+?(?:62|0)?8\d{7,11}$/.test(value.replace(/[\s\-().]/g, ''))) {
    return 'Gunakan nomor WhatsApp Indonesia yang valid, misalnya 081234567890.';
  }
}

export function contactPayload(value: ContactDraft) {
  return { name: value.name.trim(), relation: value.relation.trim(), phone: value.phone.trim(), isPrimary: value.isPrimary };
}

export function ContactFields({ value, onChange, showPrimary = false }: {
  value: ContactDraft; onChange: (next: ContactDraft) => void; showPrimary?: boolean;
}) {
  return (
    <FormSection title="Orang tua atau wali" icon="users">
      <Field label="Nama orang tua"><input className="input" name="parentName" required minLength={2} maxLength={120} value={value.name} onChange={e => onChange({ ...value, name: e.target.value })} /></Field>
      <Field label="Hubungan"><input className="input" name="relation" required placeholder="Ibu, ayah, atau wali" maxLength={40} value={value.relation} onChange={e => onChange({ ...value, relation: e.target.value })} /></Field>
      <Field label="Nomor WhatsApp"><input className="input" inputMode="tel" placeholder="0812…" maxLength={30} name="phone" required value={value.phone} onChange={e => onChange({ ...value, phone: e.target.value })} /></Field>
      {showPrimary && <label className="flex items-center gap-3 font-semibold"><input type="checkbox" className="w-5 h-5 accent-brand" checked={value.isPrimary} onChange={e => onChange({ ...value, isPrimary: e.target.checked })} />Kontak utama</label>}
    </FormSection>
  );
}

export function ContactDrawer({ studentName, endpoint, contact, primary, onSaved, onClose }: {
  studentName: string; endpoint: string; contact?: ContactDraft; primary: boolean; onSaved: () => void; onClose: () => void;
}) {
  const [draft, setDraft] = useState(contact ?? { ...emptyContact, isPrimary: primary });
  async function save() {
    const data = contactPayload(draft);
    if (contact) await patch(endpoint, data);
    else await post(endpoint, data);
    onSaved();
  }
  return (
    <FormDrawer title={contact ? 'Ubah kontak' : 'Tambah kontak'} subtitle={studentName}
      onClose={onClose} onSubmit={save} validate={{ phone: checkContactPhone }} submitLabel={contact ? 'Simpan perubahan' : 'Simpan'}>
      <ContactFields showPrimary value={draft} onChange={setDraft} />
    </FormDrawer>
  );
}
