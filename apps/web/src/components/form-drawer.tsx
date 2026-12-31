'use client';
import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { Icon } from './icons';
import { Drawer, ErrorBox, FieldErrors } from './ui';

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
type Rules = Record<string, (value: string) => string | undefined>;

function checkField(field: Control, rules: true | Rules) {
  const value = field.value.trim();
  if (field.required && (!value || field.validity.valueMissing)) {
    if (field.type === 'checkbox') return 'Centang untuk mengonfirmasi.';
    if (field instanceof HTMLSelectElement) return 'Pilih satu opsi.';
    return 'Kolom ini belum diisi.';
  }
  if (!value) return;
  if ('minLength' in field && value.length < field.minLength) return `Isi minimal ${field.minLength} karakter.`;
  if (field.type === 'email' && (field.validity.typeMismatch || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))) {
    return 'Masukkan alamat email yang valid.';
  }
  if (!field.validity.valid) return 'Periksa kembali format isian.';
  if (rules !== true) return rules[field.name]?.(value);
}

type FormDrawerProps = {
  title: string;
  subtitle: string;
  onClose: () => void;
  onSubmit: () => Promise<void>;
  children: ReactNode;
  submitLabel?: string;
  busyLabel?: string;
  disabled?: boolean;
  validate?: true | Rules;
  requireClick?: boolean;
};

/** Pasang hanya selama form dibuka agar status pengiriman dan pesan galat selalu direset. */
export function FormDrawer({ title, subtitle, onClose, onSubmit, children, disabled, validate, requireClick,
  submitLabel = 'Simpan', busyLabel = 'Menyimpan…' }: FormDrawerProps) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || disabled) return;
    setError('');
    if (validate) {
      const issues: Record<string, string> = {};
      let first: Control | undefined;
      for (const field of event.currentTarget.querySelectorAll<Control>('input, select, textarea')) {
        if (!field.willValidate || !field.name) continue;
        const message = checkField(field, validate);
        if (message) {
          issues[field.name] = message;
          first ??= field;
        }
      }
      setErrors(issues);
      if (first) {
        first.focus({ preventScroll: true });
        requestAnimationFrame(() => (first.closest('label') ?? first).scrollIntoView({ block: 'center' }));
        return;
      }
    }
    setBusy(true);
    try {
      await onSubmit();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Perubahan belum tersimpan. Coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Drawer open title={title} subtitle={subtitle} onClose={onClose} busy={busy}
      footer={<div className="space-y-3">
        {error && <div className="max-h-[25dvh] overflow-y-auto break-words"><ErrorBox message={error} /></div>}
        <div className="flex flex-wrap items-center justify-end gap-3">
          <button type="button" className="btn-ghost" disabled={busy} onClick={onClose}>Batal</button>
          <button type="submit" form={id} className="btn-primary" disabled={busy || disabled}>{busy ? busyLabel : submitLabel}</button>
        </div>
      </div>}>
      <form id={id} aria-busy={busy} noValidate={!!validate} onSubmit={submit} onChange={e => {
        setError('');
        const field: EventTarget = e.target;
        if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement)) return;
        if (validate && errors[field.name]) {
          setErrors({ ...errors, [field.name]: checkField(field, validate) ?? '' });
        }
      }}
        onKeyDown={e => {
          if (requireClick && e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault();
        }}>
        <FieldErrors.Provider value={validate ? errors : null}>
          <fieldset disabled={busy} className="min-w-0 space-y-5">{children}</fieldset>
        </FieldErrors.Provider>
      </form>
    </Drawer>
  );
}

export function FormSection({ title, icon, children }: { title: string; icon: string; children: ReactNode }) {
  return (
    <section className="min-w-0 space-y-4 border-t border-line pt-4 first:border-0 first:pt-0">
      <h3 className="flex items-center gap-2 font-bold text-brand"><Icon name={icon} size={18} />{title}</h3>
      {children}
    </section>
  );
}
