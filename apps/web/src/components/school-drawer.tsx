'use client';
import { useState } from 'react';
import { patch, post } from '@/lib/api';
import { FormDrawer, FormSection } from './form-drawer';
import { Field, SecretDialog, useToast } from './ui';

type School = { name: string; npsn: string | null; address: string | null; phone: string | null };
type Admin = { id: string; fullName: string; email: string };
type Draft = Record<string, string>;

export const slugify = (name: string) => name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50);

function SchoolFields({ data, set, creating = false, requireDetails = false }: { data: Draft; requireDetails?: boolean; set: (key: string, value: string) => void; creating?: boolean }) {
  return (
    <>
      <FormSection title="Identitas sekolah" icon="school">
        <Field label="Nama sekolah"><input className="input" name="name" required minLength={3} maxLength={150} value={data.name ?? ''} onChange={e => set('name', e.target.value)} /></Field>
        {creating && <Field label="Slug" hint="Dibuat dari nama sekolah dengan huruf kecil, angka, dan tanda hubung.">
          <input className="input" name="slug" value={data.slug ?? ''} maxLength={63} onChange={e => set('slug', e.target.value)} />
        </Field>}
        <Field label="NPSN"><input className="input" name="npsn" required={requireDetails} maxLength={requireDetails ? 20 : 30} value={data.npsn ?? ''} onChange={e => set('npsn', e.target.value)} /></Field>
      </FormSection>
      <FormSection title="Kontak sekolah" icon="chat">
        <Field label="Nomor telepon" hint={creating ? 'WhatsApp bisa disambungkan setelah sekolah diaktifkan.' : undefined}>
          <input className="input" name="phone" required={requireDetails} inputMode="tel" maxLength={30} value={data.phone ?? ''} onChange={e => set('phone', e.target.value)} />
        </Field>
        <Field label="Alamat"><textarea name="address" required={requireDetails} className="input min-h-[92px] py-3" maxLength={300} value={data.address ?? ''} onChange={e => set('address', e.target.value)} /></Field>
      </FormSection>
    </>
  );
}

function AdminFields({ data, set }: { data: Draft; set: (key: string, value: string) => void }) {
  return (
    <>
      <Field label="Nama admin sekolah">
        <input className="input" name="adminName" required minLength={2} maxLength={120} value={data.adminName ?? ''} onChange={e => set('adminName', e.target.value)} />
      </Field>
      <Field label="Email admin sekolah">
        <input className="input" name="adminEmail" required type="email" value={data.adminEmail ?? ''} onChange={e => set('adminEmail', e.target.value)} />
      </Field>
    </>
  );
}

export function SchoolProfileDrawer({ school, admins, endpoint, onClose, onSaved }: {
  school: School; admins?: Admin[]; endpoint: string; onClose: () => void; onSaved: () => void;
}) {
  const toast = useToast();
  const singleAdmin = admins?.length === 1 ? admins[0] : undefined;
  const [data, setData] = useState<Draft>({
    name: school.name, npsn: school.npsn ?? '', address: school.address ?? '', phone: school.phone ?? '',
    adminId: singleAdmin?.id ?? '', adminName: singleAdmin?.fullName ?? '', adminEmail: singleAdmin?.email ?? '',
  });
  const admin = admins?.find(user => user.id === data.adminId);
  const set = (key: string, value: string) => setData({ ...data, [key]: value });
  function selectAdmin(id: string) {
    const user = admins?.find(user => user.id === id);
    if (user) setData({ ...data, adminId: id, adminName: user.fullName, adminEmail: user.email });
  }
  async function save() {
    await patch(endpoint, {
      name: data.name.trim(), npsn: data.npsn.trim(), address: data.address.trim(), phone: data.phone.trim(),
      ...(admin && {
        adminId: admin.id,
        adminName: data.adminName.trim() !== admin.fullName ? data.adminName.trim() : undefined,
        adminEmail: data.adminEmail.trim() !== admin.email ? data.adminEmail.trim() : undefined,
      }),
    });
    onSaved(); toast('Profil sekolah diperbarui');
  }
  return (
    <FormDrawer title="Ubah profil sekolah" subtitle={school.name} onClose={onClose} onSubmit={save}
      submitLabel="Simpan perubahan" validate>
      <SchoolFields data={data} set={set} requireDetails={!!admins} />
      {admins && <FormSection title="Admin sekolah" icon="shield">
        {!singleAdmin && <Field label="Akun admin" hint={!admins.length ? 'Tambahkan admin sekolah melalui tab Akun terlebih dahulu.' : undefined}>
          <select className="input" required name="adminId" value={data.adminId} onChange={e => selectAdmin(e.target.value)}>
            <option value="" disabled>{admins.length ? 'Pilih akun admin' : 'Belum ada akun admin'}</option>
            {admins.map(user => <option key={user.id} value={user.id}>{user.fullName} · {user.email}</option>)}
          </select>
        </Field>}
        {admin && <>
          <AdminFields data={data} set={set} />
          <p className="text-sm text-muted">Jika email diubah, admin perlu masuk menggunakan email baru.</p>
        </>}
      </FormSection>}
    </FormDrawer>
  );
}

type NewSchoolProps = { onClose: () => void; onDone: () => void; preset?: Draft };
type Secret = { label: string; value: string }[];

function CreateSchool({ onClose, onDone, preset, showSecret }: NewSchoolProps & { showSecret: (rows: Secret) => void }) {
  const [data, setData] = useState<Draft>(preset ?? {});
  function set(key: string, value: string) {
    setData({ ...data, [key]: value, ...(key === 'name' ? { slug: slugify(value) } : {}) });
  }
  async function save() {
    const { name, slug, adminName, adminEmail, npsn, address, phone, registrationId } = data;
    const result = await post('/platform/tenants', {
      name: name.trim(), slug: slug?.trim() || slugify(name), adminName: adminName.trim(), adminEmail: adminEmail.trim(),
      npsn: npsn.trim(), address: address.trim(), phone: phone.trim(), registrationId: registrationId || undefined,
    });
    showSecret([{ label: 'Sekolah', value: name }, { label: 'Email admin', value: result.admin.email }, { label: 'Kata sandi sementara', value: result.admin.temporaryPassword }]);
    onClose(); onDone();
  }
  return (
    <FormDrawer title="Tambah sekolah" subtitle="Buat profil sekolah dan akun admin pertama." onClose={onClose} onSubmit={save}
      validate={{ slug: value => /^[a-z0-9][a-z0-9-]{1,62}$/.test(value) ? undefined : 'Gunakan minimal 2 huruf kecil atau angka. Tanda hubung boleh di tengah.' }}>
      <SchoolFields creating requireDetails data={data} set={set} />
      <FormSection title="Admin sekolah" icon="shield">
        <AdminFields data={data} set={set} />
        <p className="text-sm rounded-2xl bg-brand-soft p-3">Akun baru bisa digunakan setelah sekolah diaktifkan. Lakukan aktivasi setelah pembayaran diterima.</p>
      </FormSection>
    </FormDrawer>
  );
}

export function NewSchoolDrawer({ open, ...props }: NewSchoolProps & { open: boolean }) {
  const [secret, setSecret] = useState<Secret | null>(null);
  return (
    <>
      {open && <CreateSchool {...props} showSecret={setSecret} />}
      <SecretDialog open={!!secret} title="Sekolah dibuat" rows={secret ?? []} onClose={() => setSecret(null)} />
    </>
  );
}
