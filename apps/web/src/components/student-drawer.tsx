'use client';
import { useContext, useId, useState } from 'react';
import { patch, post } from '@/lib/api';
import { ContactFields, checkContactPhone, contactPayload, emptyContact } from './contact-drawer';
import { FormDrawer, FormSection } from './form-drawer';
import { ErrorBox, Field, FieldErrors, RequiredMark, Select } from './ui';

type SchoolClass = { id: string; name: string };
export type EditableStudent = {
  id: string;
  fullName: string;
  nis: string | null;
  nisn: string | null;
  gender: 'L' | 'P' | null;
  entryYear: number | null;
  class: SchoolClass | null;
  status: 'AKTIF' | 'LULUS' | 'PINDAH' | 'NONAKTIF';
};

export function StudentDrawer({ student, classes, endpoint, onClose, onSaved }: {
  student?: EditableStudent;
  classes: { data: SchoolClass[] | null; error: string | null; reload: () => void };
  endpoint: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [contact, setContact] = useState(emptyContact);
  const initial = {
    fullName: student?.fullName ?? '', nis: student?.nis ?? '', nisn: student?.nisn ?? '',
    gender: student?.gender ?? '', entryYear: student?.entryYear?.toString() ?? '',
    classId: student?.class?.id ?? '', status: student?.status ?? 'AKTIF',
  };
  const [form, setForm] = useState(initial);
  const [confirmed, setConfirmed] = useState(false);
  const moving = !!student?.class && form.classId !== initial.classId;
  const destination = classes.data?.find(c => c.id === form.classId);
  const changed = (Object.keys(initial) as (keyof typeof initial)[]).filter(key => form[key].trim() !== initial[key].trim());

  function change(key: keyof typeof form, value: string) {
    if (key === 'classId') setConfirmed(false);
    setForm(prev => ({ ...prev, [key]: value }));
  }

  async function save() {
    if (student) {
      if (!changed.length) throw new Error('Belum ada perubahan data siswa.');
      const changes = Object.fromEntries(changed.map(key => [
        key, key === 'entryYear' ? Number(form.entryYear) : form[key].trim(),
      ]));
      await patch(endpoint, changes);
    } else {
      await post(endpoint, {
        fullName: form.fullName.trim(), nis: form.nis.trim(), nisn: form.nisn.trim(),
        gender: form.gender, entryYear: Number(form.entryYear), classId: form.classId,
        contacts: [contactPayload(contact)],
      });
    }
    onSaved();
  }

  return (
    <FormDrawer title={student ? 'Ubah siswa' : 'Tambah siswa'} subtitle={student?.fullName ?? 'Daftarkan siswa dan tentukan kelasnya.'}
      onClose={onClose} onSubmit={save} validate={{
        entryYear: year => /^\d{4}$/.test(year) && Number(year) >= 1990 && Number(year) <= 2100
          ? undefined : 'Isi tahun masuk antara 1990 dan 2100.',
        phone: checkContactPhone,
      }} submitLabel={student ? 'Simpan perubahan' : 'Simpan'}>
      <FormSection title="Identitas siswa" icon="user">
        <Field label="Nama lengkap">
          <input className="input" required name="fullName" minLength={2} maxLength={150} value={form.fullName} onChange={e => change('fullName', e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-x-3 gap-y-4">
          <Field label="NIS"><input className="input" required name="nis" maxLength={30} value={form.nis} onChange={e => change('nis', e.target.value)} /></Field>
          <Field label="NISN"><input className="input" required name="nisn" maxLength={30} value={form.nisn} onChange={e => change('nisn', e.target.value)} /></Field>
        </div>
        <div className="grid gap-x-3 gap-y-4 sm:grid-cols-2">
          <Field label="Jenis kelamin">
            <Select name="gender" required className="!pl-3 !pr-1" value={form.gender} onChange={v => change('gender', v)}>
              <option value="" disabled>Pilih</option><option value="L">Laki-laki</option><option value="P">Perempuan</option>
            </Select>
          </Field>
          <Field label="Tahun masuk">
            <input className="input" required name="entryYear" inputMode="numeric" maxLength={4} placeholder="Contoh 2026" value={form.entryYear} onChange={e => change('entryYear', e.target.value)} />
          </Field>
        </div>
      </FormSection>
      <FormSection title={student ? 'Kelas dan status' : 'Penempatan siswa'} icon="school">
        <div className={student ? 'grid sm:grid-cols-2 gap-x-3 gap-y-4' : ''}>
          <Field label="Kelas">
            <select className="input" name="classId" required value={form.classId} onChange={e => change('classId', e.target.value)}>
              {!student?.class && <option value="" disabled>{!classes.data ? 'Menunggu daftar kelas…' : 'Pilih kelas'}</option>}
              {student?.class && !classes.data?.some(c => c.id === student?.class?.id) && <option value={student.class.id}>{student.class.name}</option>}
              {classes.data?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          {student && <Field label="Status siswa">
            <Select name="status" required value={form.status} onChange={v => change('status', v)}>
              <option value="AKTIF">Aktif</option><option value="LULUS">Lulus</option>
              <option value="PINDAH">Pindah sekolah</option><option value="NONAKTIF">Nonaktif</option>
            </Select>
          </Field>}
        </div>
        {moving && student.class && <ConfirmMove from={student.class.name} to={destination?.name} checked={confirmed} onChange={setConfirmed} />}
        {form.status !== 'AKTIF' && <p className="text-sm text-muted">Siswa tidak muncul di daftar absensi aktif. Riwayat absensi dan nilai tetap tersimpan.</p>}
        {!student?.class && classes.data?.length === 0 && <p className="text-sm text-muted">Tambahkan kelas di menu Akademik terlebih dahulu.</p>}
        {classes.error && <ErrorBox message="Daftar kelas gagal dimuat." onRetry={classes.reload} />}
      </FormSection>
      {!student && <ContactFields value={contact} onChange={setContact} />}
    </FormDrawer>
  );
}

function ConfirmMove({ from, to, checked, onChange }: { from: string; to?: string; checked: boolean; onChange: (value: boolean) => void }) {
  const error = useContext(FieldErrors)?.confirmMove;
  const id = useId();
  return (
    <label className="flex items-start gap-3 rounded-2xl bg-brand-tint p-3 text-sm">
      <input type="checkbox" name="confirmMove" required className="h-5 w-5 shrink-0 accent-brand"
        aria-invalid={!!error} aria-describedby={error ? id : undefined} checked={checked} onChange={e => onChange(e.target.checked)} />
      <span>Konfirmasi pindah dari kelas <strong>{from}</strong> ke <strong>{to}</strong>.<RequiredMark />
        {error && <span id={id} className="mt-1 block text-xs font-semibold text-[#B42318] dark:text-[#FF9189]">{error}</span>}
      </span>
    </label>
  );
}
