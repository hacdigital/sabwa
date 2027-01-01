'use client';
import { cloneElement, createContext, isValidElement, useId, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './icons';
import { Sparkline } from './charts';
import { STATUS_LABEL, STATUS_STYLE } from '@/lib/format';

// ------------------------------------------------------------------ Toast
type ToastKind = 'ok' | 'error';
interface Toast { id: number; kind: ToastKind; text: string }
const ToastCtx = createContext<(text: string, kind?: ToastKind) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((text: string, kind: ToastKind = 'ok') => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, kind, text }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), kind === 'error' ? 7000 : 3500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-24 sm:bottom-6 right-4 left-4 sm:left-auto pointer-events-none z-40 flex flex-col gap-2 sm:w-[390px]" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`slidein flex items-start gap-3 rounded-2xl px-4 py-3 text-sm font-semibold shadow-lift text-white ${t.kind === 'ok' ? 'bg-brand-deep' : 'bg-st-alpa'}`}>
            <span className={`mt-0.5 w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${t.kind === 'ok' ? 'bg-accent text-accent-ink' : 'bg-white/25'}`}><Icon name={t.kind === 'ok' ? 'check' : 'alert'} size={15} stroke={2.6} /></span>
            <span className="pt-0.5">{t.text}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// ------------------------------------------------------------------ Layout kecil
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 mb-7">
      <div className="flex items-stretch gap-4">
        <span className="w-1.5 rounded-full bg-gradient-to-b from-accent to-brand hidden sm:block" aria-hidden="true" />
        <div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight">{title}</h1>
          {subtitle && <p className="text-muted mt-1 max-w-2xl">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3 no-print">{actions}</div>}
    </header>
  );
}

export function Skeleton({ className = 'h-24' }: { className?: string }) {
  return <div className={`shimmer rounded-2xl ${className}`} aria-hidden="true" />;
}

export function LoadingBlock() {
  return <div className="space-y-3" role="status" aria-label="Memuat"><Skeleton className="h-14" /><Skeleton className="h-14" /><Skeleton className="h-14" /></div>;
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="pop rounded-2xl border border-[#F0C2BE] bg-[#FDEDEC] p-4 text-sm text-[#8E2620] flex flex-wrap items-center gap-3 justify-between">
      <span className="flex min-w-0 items-center gap-2"><Icon name="alert" className="shrink-0" size={18} /><span className="min-w-0 break-words">{message}</span></span>
      {onRetry && <button type="button" className="btn-ghost !min-h-[40px]" onClick={onRetry}>Muat ulang</button>}
    </div>
  );
}

export function Empty({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="text-center py-12 px-4">
      <div className="relative mx-auto mb-5 w-20 h-20">
        <span className="absolute inset-0 rounded-[28px] bg-brand-tint rotate-6" />
        <span className="float absolute inset-0 rounded-[28px] bg-gradient-to-br from-brand to-brand-dark text-white flex items-center justify-center shadow-glow"><Icon name="sparkle" size={30} /></span>
      </div>
      <p className="font-display font-extrabold text-xl">{title}</p>
      {hint && <p className="text-muted mt-1.5 max-w-md mx-auto">{hint}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Badge({ children, tone = 'gray' }: { children: ReactNode; tone?: 'gray' | 'green' | 'amber' | 'red' | 'blue' }) {
  const tones = { gray: 'bg-[#E8EFEE] text-[#3E5558]', green: 'bg-brand-tint text-brand-dark', amber: 'bg-[#FFEBC2] text-[#6B4600]', red: 'bg-[#F9DCDA] text-[#8E2620]', blue: 'bg-[#DCE6FB] text-[#1F3F9A]' };
  const dots = { gray: '#7A8E91', green: '#0E7C7B', amber: '#E09100', red: '#C23A32', blue: '#2F5FD0' };
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${tones[tone]}`}><span className="w-1.5 h-1.5 rounded-full" style={{ background: dots[tone] }} />{children}</span>;
}

export function StatusChip({ status, emptyLabel = 'Belum diisi' }: { status: string | null; emptyLabel?: string }) {
  if (!status || !STATUS_STYLE[status]) return <Badge>{status ?? emptyLabel}</Badge>;
  const s = STATUS_STYLE[status];
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold" style={{ background: s.bg, color: s.fg }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: s.fg, opacity: 0.8 }} />
      {STATUS_LABEL[status]}
    </span>
  );
}

// ------------------------------------------------------------------ Form
export const FieldErrors = createContext<Record<string, string> | null>(null);

export function RequiredMark() {
  return <span aria-hidden="true" className="ml-1.5 whitespace-nowrap text-xs font-semibold text-[#B42318] dark:text-[#FF9189]">*Wajib diisi</span>;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  const errors = useContext(FieldErrors);
  const errorId = useId();
  const control = isValidElement<React.HTMLProps<HTMLElement>>(children) ? children : null;
  const error = control?.props.name && errors?.[control.props.name];
  return (
    <label className="block min-w-0">
      <span className="label">{label}{errors && control?.props.required && <RequiredMark />}</span>
      {error && control ? cloneElement(control, { 'aria-invalid': true, 'aria-describedby': errorId }) : children}
      {error && <span id={errorId} className="mt-1 block text-xs font-semibold text-[#B42318] dark:text-[#FF9189]">{error}</span>}
      {hint && <span className="text-xs text-muted mt-1 block">{hint}</span>}
    </label>
  );
}

export function Select({ value, onChange, children, label, className = '', ...props }: Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> & { value: string; onChange: (v: string) => void; label?: string }) {
  return <select {...props} aria-label={label} className={`input ${className}`} value={value} onChange={(e) => onChange(e.target.value)}>{children}</select>;
}

// ------------------------------------------------------------------ Modal, Drawer & konfirmasi
let openModalCount = 0;
let prevHtmlOverflow = '';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function useOverlayBehavior(open: boolean, mounted: boolean, ref: React.RefObject<HTMLDivElement | null>, onCloseRef: React.MutableRefObject<() => void>, busyRef: React.MutableRefObject<boolean>) {
  useEffect(() => {
    if (!open || !mounted) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!busyRef.current) onCloseRef.current();
        return;
      }
      if (e.key === 'Tab' && ref.current) {
        const items = Array.from(ref.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
          (el) => !el.matches(':disabled') && (el.offsetParent !== null || el === document.activeElement),
        );
        if (items.length === 0) {
          e.preventDefault();
          ref.current.focus({ preventScroll: true });
          return;
        }
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (e.shiftKey) {
          if (!active || active === first || active === ref.current || !ref.current.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (!active || active === last || !ref.current.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', onKey);
    if (openModalCount === 0) {
      prevHtmlOverflow = document.documentElement.style.overflow;
      document.documentElement.style.overflow = 'hidden';
    }
    openModalCount += 1;
    return () => {
      document.removeEventListener('keydown', onKey);
      openModalCount = Math.max(0, openModalCount - 1);
      if (openModalCount === 0) document.documentElement.style.overflow = prevHtmlOverflow;
      if (prev?.isConnected) prev.focus({ preventScroll: true });
    };
  }, [open, mounted, ref, onCloseRef, busyRef]);
}

export function Modal({ open, title, onClose, children, wide, busy = false }: { open: boolean; title: string; onClose: () => void; children: ReactNode; wide?: boolean; busy?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const busyRef = useRef(busy);
  onCloseRef.current = onClose;
  busyRef.current = busy;
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);
  useOverlayBehavior(open, mounted, ref, onCloseRef, busyRef);

  if (!open || !mounted) return null;
  return createPortal(
    <div className="fade fixed inset-0 z-50 bg-[rgba(6,54,59,0.52)] flex items-center justify-center p-4" onMouseDown={(e) => { if (e.target === e.currentTarget && !busyRef.current) onCloseRef.current(); }}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={`pop bg-surface w-full ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'} max-h-[92dvh] overflow-y-auto rounded-[30px] p-6 shadow-lift outline-none`}>
        <div className="flex items-start justify-between gap-4 mb-5">
          <h2 className="min-w-0 break-words font-display text-xl font-extrabold">{title}</h2>
          <button type="button" disabled={busy} onClick={() => onCloseRef.current()} aria-label="Tutup" className="w-10 h-10 shrink-0 rounded-xl hover:bg-canvas flex items-center justify-center transition-colors disabled:opacity-40"><Icon name="x" /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** Panel samping kanan (slide-over drawer) untuk alur form/detail yang butuh konteks daftar tetap terlihat. */
export function Drawer({ open, title, subtitle, onClose, children, footer, busy = false }: { open: boolean; title: string; subtitle?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; busy?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const busyRef = useRef(busy);
  onCloseRef.current = onClose;
  busyRef.current = busy;
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);
  useOverlayBehavior(open, mounted, ref, onCloseRef, busyRef);

  if (!open || !mounted) return null;
  return createPortal(
    <div className="fade fixed inset-0 z-50 bg-[rgba(6,54,59,0.4)] flex justify-end" onMouseDown={(e) => { if (e.target === e.currentTarget && !busyRef.current) onCloseRef.current(); }}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="drawer-in bg-surface w-full sm:max-w-[460px] h-screen h-[100dvh] flex flex-col border-l border-line shadow-lift outline-none">
        <div className="shrink-0 flex items-start justify-between gap-4 px-5 sm:px-6 py-5 border-b border-line">
          <div className="min-w-0">
            <h2 className="font-display text-xl font-extrabold leading-tight break-words">{title}</h2>
            {subtitle && <p className="text-sm text-muted mt-1 break-words">{subtitle}</p>}
          </div>
          <button type="button" disabled={busy} onClick={() => onCloseRef.current()} aria-label="Tutup panel" className="w-10 h-10 rounded-xl hover:bg-canvas flex items-center justify-center shrink-0 transition-colors disabled:opacity-40"><Icon name="x" /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 py-5">{children}</div>
        {footer && <div className="shrink-0 px-5 sm:px-6 py-4 border-t border-line bg-surface">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Confirm({ open, title, text, confirmLabel = 'Ya, lanjutkan', danger, onConfirm, onClose }: { open: boolean; title: string; text: string; confirmLabel?: string; danger?: boolean; onConfirm: () => void | Promise<void>; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (!open) setError(''); }, [open]);
  async function confirm() {
    if (busy) return;
    setBusy(true); setError('');
    try { await onConfirm(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Tindakan gagal. Coba lagi.'); }
    finally { setBusy(false); }
  }
  return (
    <Modal open={open} title={title} onClose={onClose} busy={busy}>
      <div className="flex gap-3 items-start">
        <span className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${danger ? 'bg-[#F9DCDA] text-[#8E2620]' : 'bg-brand-tint text-brand-dark'}`}><Icon name={danger ? 'alert' : 'shield'} /></span>
        <p className="min-w-0 break-words text-muted leading-relaxed pt-1">{text}</p>
      </div>
      {error && <div className="mt-4"><ErrorBox message={error} /></div>}
      <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
        <button className="btn-ghost" disabled={busy} onClick={onClose}>Batal</button>
        <button className={danger ? 'btn-danger' : 'btn-primary'} disabled={busy} onClick={confirm}>{busy ? 'Memproses…' : confirmLabel}</button>
      </div>
    </Modal>
  );
}

/** Menampilkan kata sandi sementara satu kali (tidak disimpan di tempat lain). */
export function SecretDialog({ open, title, rows, onClose }: { open: boolean; title: string; rows: { label: string; value: string }[]; onClose: () => void }) {
  return (
    <Modal open={open} title={title} onClose={onClose}>
      <p className="text-sm text-muted mb-4">Catat sekarang. Kata sandi sementara ini <strong>tidak akan ditampilkan lagi</strong>. Pengguna wajib menggantinya saat pertama masuk.</p>
      <dl className="space-y-3">
        {rows.map((r) => (
          <div key={r.label} className="rounded-2xl bg-canvas border border-line p-3">
            <dt className="text-xs font-bold text-muted">{r.label}</dt>
            <dd className="font-mono text-base break-all select-all">{r.value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-6 text-right"><button className="btn-primary" onClick={onClose}>Sudah saya catat</button></div>
    </Modal>
  );
}

// ------------------------------------------------------------------ Tab & tabel
export function Tabs({ tabs, value, onChange }: { tabs: { key: string; label: string }[]; value: string; onChange: (k: string) => void }) {
  return (
    <div role="tablist" className="flex gap-1.5 overflow-x-auto p-1.5 mb-6 rounded-[22px] bg-surface/70 border border-white shadow-soft w-fit max-w-full no-print">
      {tabs.map((t) => (
        <button key={t.key} role="tab" aria-selected={value === t.key} onClick={() => onChange(t.key)}
          className={`min-h-[42px] px-4 rounded-2xl font-bold text-sm whitespace-nowrap transition-all duration-200 ${value === t.key ? 'text-white shadow-glow' : 'text-muted hover:bg-brand-soft hover:text-ink'}`}
          style={value === t.key ? { background: 'linear-gradient(135deg,#14958F,#0A5F63)' } : undefined}>{t.label}</button>
      ))}
    </div>
  );
}

export function Pager({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 mt-4 text-sm no-print">
      <span className="text-muted">{total} data · halaman {page} dari {pages}</span>
      <div className="flex gap-2">
        <button className="btn-ghost !min-h-[40px]" disabled={page <= 1} onClick={() => onPage(page - 1)}>Sebelumnya</button>
        <button className="btn-ghost !min-h-[40px]" disabled={page >= pages} onClick={() => onPage(page + 1)}>Berikutnya</button>
      </div>
    </div>
  );
}

const TONES = {
  green: { g: 'linear-gradient(135deg,#14958F,#0A5F63)', fg: '#fff', line: '#0E7C7B', icon: 'users' },
  amber: { g: 'linear-gradient(135deg,#FFC15C,#F5A524)', fg: '#3B2800', line: '#E09100', icon: 'doc' },
  blue: { g: 'linear-gradient(135deg,#5B86EA,#2F5FD0)', fg: '#fff', line: '#2F5FD0', icon: 'chart' },
  red: { g: 'linear-gradient(135deg,#E5655C,#C23A32)', fg: '#fff', line: '#C23A32', icon: 'alert' },
};

export function StatCard({ label, value, tone = 'green', icon, hint, spark, suffix }: { label: string; value: ReactNode; tone?: keyof typeof TONES; icon?: string; hint?: string; spark?: number[]; suffix?: string }) {
  const t = TONES[tone];
  return (
    <div className="card !p-3.5 sm:!p-5 h-full min-w-0 relative overflow-hidden flex flex-col">
      <span className="absolute -right-7 -top-7 w-20 h-20 sm:w-28 sm:h-28 rounded-full opacity-[.09]" style={{ background: t.line }} aria-hidden="true" />
      <div className="flex items-start justify-between gap-2 relative">
        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-[14px] sm:rounded-[18px] flex items-center justify-center shadow-soft shrink-0" style={{ background: t.g, color: t.fg }}><Icon name={icon ?? t.icon} size={20} /></div>
        {spark && <Sparkline values={spark} color={t.line} />}
      </div>
      <div className="relative mt-3 sm:mt-4 font-display text-[26px] sm:text-[34px] font-extrabold tracking-tight leading-none">{typeof value === 'number' ? <span className="tabular-nums">{value.toLocaleString('id-ID')}{suffix}</span> : value}</div>
      <div className="relative text-xs sm:text-sm text-muted mt-1 sm:mt-1.5 leading-snug break-words">{label}</div>
      {hint && <div className="relative text-[11px] sm:text-xs font-semibold mt-auto pt-1.5 sm:pt-2 leading-snug" style={{ color: t.line }}>{hint}</div>}
    </div>
  );
}

/** Tombol status absensi (Hadir/Sakit/Izin/Alpa[/Terlambat]) berukuran sentuh 44px. */
export function StatusPicker({ value, onChange, disabled, withLate }: { value: string | null; onChange: (s: string) => void; disabled?: boolean; withLate?: boolean }) {
  const opts = withLate ? ['HADIR', 'TERLAMBAT', 'SAKIT', 'IZIN', 'ALPA'] : ['HADIR', 'SAKIT', 'IZIN', 'ALPA'];
  return (
    <div role="group" className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${opts.length},minmax(0,1fr))` }}>
      {opts.map((o) => {
        const on = value === o;
        const s = STATUS_STYLE[o];
        return (
          <button key={o} type="button" disabled={disabled} aria-pressed={on} onClick={() => onChange(o)}
            className={`flex-1 min-h-[44px] rounded-xl text-[13px] font-bold disabled:opacity-60 transition-all duration-150 active:scale-95 ${on ? 'shadow-soft scale-[1.03]' : 'hover:bg-canvas'}`}
            style={on ? { background: s.bg, color: s.fg, border: `2px solid ${s.bg}` } : { background: 'rgb(var(--surface))', color: 'rgb(var(--muted))', border: '1.5px solid var(--field-border)' }}>
            {STATUS_LABEL[o]}
          </button>
        );
      })}
    </div>
  );
}
