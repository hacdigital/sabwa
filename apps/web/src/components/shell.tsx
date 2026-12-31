'use client';
import { BRAND } from '@/lib/brand';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Icon, Logo } from './icons';
import { LoadingBlock } from './ui';
import { ThemeToggle } from './theme';
import { TZ, fmtDay, initials } from '@/lib/format';
import { post } from '@/lib/api';
import { navFor, useAuth, type Me, type NavItem } from '@/lib/auth';

const ROLE_LABEL = { PLATFORM_ADMIN: 'Pengelola platform', ADMIN: 'Admin sekolah', KEPSEK: 'Kepala sekolah', GURU: 'Guru', SISWA: 'Siswa' } as const;

function useClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); const t = setInterval(() => setNow(new Date()), 15000); return () => clearInterval(t); }, []);
  return now;
}

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link href={item.href} aria-current={active ? 'page' : undefined}
      className={`group relative flex items-center gap-3 min-h-[50px] pl-2.5 pr-3 rounded-2xl text-[15px] transition-all duration-200 ${active ? 'bg-white/[0.14] text-white font-bold' : 'text-[#CFE6E4] hover:bg-white/[0.08] hover:text-white hover:translate-x-0.5'}`}>
      <span className={`absolute -left-4 top-1/2 -translate-y-1/2 w-1.5 rounded-r-full bg-accent transition-all duration-300 ${active ? 'h-7 opacity-100' : 'h-0 opacity-0'}`} />
      <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all duration-200 ${active ? 'bg-accent text-accent-ink shadow-amber' : 'bg-white/10 group-hover:bg-white/20'}`}><Icon name={item.icon} size={19} /></span>
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

/** Mode dukungan: super admin sedang bertindak sebagai admin sekolah. Selalu terlihat agar tidak tertukar. */
function SupportBanner({ school }: { school: string }) {
  const [busy, setBusy] = useState(false);
  const exit = async () => { setBusy(true); try { await post('/auth/support-exit'); location.href = '/platform/sekolah'; } catch { setBusy(false); } };
  return (
    <div role="status" className="sticky top-14 lg:top-16 z-10 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-8 py-2.5 text-sm font-bold text-accent-ink" style={{ background: 'linear-gradient(90deg,#FFC15C,#F5A524)' }}>
      <span className="flex items-center gap-2"><Icon name="shield" size={18} />Mode kelola sekolah: {school}. Perubahan tercatat atas nama Super Admin.</span>
      <button onClick={exit} disabled={busy} className="rounded-xl bg-surface/80 hover:bg-surface px-3 min-h-[36px] font-extrabold">{busy ? 'Keluar…' : 'Kembali ke Super Admin'}</button>
    </div>
  );
}

/** Pengingat masa layanan untuk admin/kepsek sekolah. Aplikasi tetap bisa dipakai; hanya pengelola yang dapat menonaktifkan. */
function ServiceBanner({ service }: { service: NonNullable<Me['service']> }) {
  const over = service.daysLeft <= 0;
  const text = over
    ? `Masa layanan sekolah telah melewati jatuh tempo. Mohon hubungi pengelola ${BRAND.name} untuk konfirmasi perpanjangan.`
    : `Masa layanan sekolah berakhir ${service.daysLeft} hari lagi (${fmtDay(service.endsAt)}). Hubungi pengelola ${BRAND.name} untuk perpanjangan.`;
  const cls = service.level === 'danger' ? 'bg-[#FDEDEC] text-[#8E2620]' : service.level === 'warn' ? 'bg-[#FFF3D6] text-[#6B4600]' : 'bg-brand-soft text-brand-dark';
  return <div role="status" className={`px-4 sm:px-8 py-2.5 text-sm font-semibold flex items-center gap-2 ${cls}`}><Icon name="clock" size={18} />{text}</div>;
}

export function AppShell({ children }: { children: ReactNode }) {
  const { me, loading, logout } = useAuth();
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const now = useClock();

  useEffect(() => { if (!loading && !me) router.replace('/login'); }, [loading, me, router]);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (me?.user.mustChangePassword && path !== '/ganti-sandi') router.replace('/ganti-sandi');
  }, [me, path, router]);

  if (loading || !me) return <div className="p-8 max-w-xl mx-auto"><LoadingBlock /></div>;
  const { main, wali } = navFor(me);
  const isActive = (h: string) => path === h || (h !== '/dashboard' && h !== '/platform' && path.startsWith(h + '/'));
  const dateText = now?.toLocaleDateString('id-ID', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) ?? '';
  const timeText = now?.toLocaleTimeString('id-ID', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).replace('.', ':') ?? '';

  const sidebar = (
    <div className="sidebar-content flex flex-col gap-6 h-full relative">
      <div className="flex items-center gap-3 px-1">
        <Logo size={44} />
        <div className="min-w-0"><div className="font-display text-xl font-extrabold leading-tight">{BRAND.name}</div><div className="text-xs text-[#9FCBC8] truncate">{me.school?.name ?? 'Pengelola platform'}</div></div>
      </div>
      <nav aria-label="Menu utama" className="flex flex-col gap-1.5 pl-4 -ml-4 pr-0">
        {main.map((i) => <NavLink key={i.href} item={i} active={isActive(i.href)} />)}
        {wali.length > 0 && (
          <div className="mt-5 mb-1 mx-1 rounded-2xl glass px-3 py-2 flex items-center gap-2 text-xs font-bold text-[#E6F4F2]"><Icon name="school" size={15} />Wali kelas {me.homeroom?.className}</div>
        )}
        {wali.map((i) => <NavLink key={i.href} item={i} active={isActive(i.href)} />)}
      </nav>
      <div className="mt-auto rounded-2xl glass p-3 flex items-center gap-3">
        <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#FFC15C] to-[#F5A524] text-accent-ink font-extrabold flex items-center justify-center shrink-0 shadow-amber">{initials(me.user.fullName)}</div>
        <div className="min-w-0 flex-1"><div className="text-sm font-bold truncate">{me.user.fullName}</div><div className="text-xs text-[#CFE6E4]">{ROLE_LABEL[me.user.role]}</div></div>
        <button onClick={logout} aria-label="Keluar" title="Keluar" className="w-10 h-10 rounded-xl hover:bg-white/15 flex items-center justify-center transition-colors"><Icon name="logout" size={20} /></button>
      </div>
    </div>
  );

  const bottom = [...main, ...wali].slice(0, 4);

  return (
    <div className="min-h-screen">
      <aside className="desktop-sidebar hidden lg:block fixed inset-y-0 left-0 z-30 w-[284px] text-white p-5 h-[100dvh] overflow-clip isolate" style={{ background: 'linear-gradient(170deg,#0B5A5F 0%,#0A4F55 45%,#06363B 100%)' }}>
        <div className="absolute inset-0 dots pointer-events-none" aria-hidden="true" />
        <div className="absolute -top-24 -left-20 w-72 h-72 rounded-full bg-[#14958F]/40 blur-3xl pointer-events-none" aria-hidden="true" />
        <div className="absolute -bottom-28 -right-24 w-72 h-72 rounded-full bg-accent/20 blur-3xl pointer-events-none" aria-hidden="true" />
        <div className="relative h-full">{sidebar}</div>
      </aside>

      <div className="min-w-0 min-h-screen flex flex-col pt-14 lg:pt-16 lg:pl-[284px]">
        <header className="topbar hidden lg:flex fixed top-0 right-0 left-[284px] z-20 h-16 items-center justify-between px-8 backdrop-blur-xl bg-surface/60 border-b border-white isolate">
          <div className="flex items-center gap-3 text-sm">
            <span className="live-dot w-2.5 h-2.5 rounded-full bg-accent" aria-hidden="true" />
            <span className="font-bold">{dateText}</span>
            <span className="px-2.5 py-1 rounded-full bg-brand-tint text-brand-dark font-extrabold tabular-nums">{timeText} WIB</span>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <span className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface border border-line text-sm font-semibold"><Icon name="building" size={16} />{me.school?.name ?? 'Platform'}</span>
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#14958F] to-[#0A4F55] text-white font-extrabold text-sm flex items-center justify-center shadow-glow" title={me.user.fullName}>{initials(me.user.fullName)}</div>
          </div>
        </header>

        <div className="lg:hidden fixed top-0 inset-x-0 z-30 text-white flex items-center justify-between px-4 h-14 no-print isolate" style={{ background: 'linear-gradient(90deg,#0A4F55,#06363B)' }}>
          <div className="flex items-center gap-2"><Logo size={30} /><span className="font-display font-extrabold">{BRAND.name}</span></div>
          <div className="flex items-center gap-1"><ThemeToggle onDark /><button onClick={() => setOpen(true)} aria-label="Buka menu" className="w-11 h-11 rounded-xl hover:bg-white/10 flex items-center justify-center"><Icon name="menu" /></button></div>
        </div>
        {open && (
          <div className="fade lg:hidden fixed inset-0 z-40 bg-[rgba(6,54,59,0.6)] backdrop-blur-sm" onClick={() => setOpen(false)}>
            <div className="slidein w-[300px] max-w-[86vw] h-full text-white p-5 overflow-y-auto relative" style={{ background: 'linear-gradient(170deg,#0B5A5F,#06363B)' }} onClick={(e) => e.stopPropagation()}>
              <div className="absolute inset-0 dots pointer-events-none" aria-hidden="true" /><div className="relative h-full">{sidebar}</div>
            </div>
          </div>
        )}

        {me.user.support && <SupportBanner school={me.school?.name ?? ''} />}
        {!me.user.support && me.service && <ServiceBanner service={me.service} />}
        <main className="flex-1 min-w-0 p-4 sm:p-8 pb-28 lg:pb-10">{children}</main>
      </div>

      <nav aria-label="Menu cepat" className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface/90 backdrop-blur-xl border-t border-line grid px-2 pt-1.5 pb-2 no-print" style={{ gridTemplateColumns: `repeat(${bottom.length}, minmax(0,1fr))` }}>
        {bottom.map((i) => (
          <Link key={i.href} href={i.href} aria-current={isActive(i.href) ? 'page' : undefined} className="flex flex-col items-center justify-center gap-0.5 min-h-[56px] text-[11px] font-bold">
            <span className={`w-14 h-8 rounded-full flex items-center justify-center transition-all duration-300 ${isActive(i.href) ? 'bg-brand text-white shadow-glow' : 'text-muted'}`}><Icon name={i.icon} size={21} /></span>
            <span className={isActive(i.href) ? 'text-brand' : 'text-muted'}>{i.label.split(' ')[0]}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
