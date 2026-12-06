'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Icon, Logo } from '../icons';
import { BRAND } from '@/lib/brand';
import { ThemeToggle } from '../theme';

const LINKS = [
  { href: '/', label: 'Beranda', icon: 'home' },
  { href: '/tampilan', label: 'Tampilan', icon: 'layers' },
  { href: '/keunggulan', label: 'Keunggulan', icon: 'award' },
  { href: '/faq', label: 'FAQ', icon: 'chat' },
];

/** Dua kotak tindakan di navigasi: pendaftaran PIC (kotak bergaris) dan masuk aplikasi (kotak kuning). */
export function NavBoxes({ onNavigate, stacked }: { onNavigate?: () => void; stacked?: boolean }) {
  return (
    <div className={stacked ? 'grid gap-3' : 'flex items-center gap-2.5'}>
      <Link href="/daftar-pic" onClick={onNavigate} className="group inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-2xl border-2 border-brand-dark text-brand-dark font-extrabold text-[14px] bg-surface/70 transition duration-200 hover:bg-brand-dark hover:text-white active:scale-[.97]">
        <Icon name="school" size={18} />Daftar PIC Sekolah
      </Link>
      <Link href="/login" onClick={onNavigate} className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-2xl font-extrabold text-[14px] text-accent-ink shadow-amber transition duration-200 hover:-translate-y-0.5 hover:brightness-105 active:scale-[.97]" style={{ background: 'linear-gradient(135deg,#FFC15C,#F5A524)' }}>
        <Icon name="zap" size={18} />Masuk Aplikasi {BRAND.name}
      </Link>
    </div>
  );
}

export function SiteShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <header className={`sticky top-0 z-40 transition-all duration-300 ${scrolled ? 'bg-surface/80 backdrop-blur-xl shadow-soft border-b border-white' : 'bg-transparent'}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 shrink-0" aria-label={`${BRAND.name}, ke beranda`}>
            <Logo size={42} />
            <span className="leading-tight">
              <span className="block font-display text-2xl font-extrabold tracking-tight">{BRAND.name}</span>
              <span className="hidden sm:block text-[11px] text-muted -mt-0.5">{BRAND.full}</span>
            </span>
          </Link>

          <nav aria-label="Navigasi utama" className="hidden lg:flex items-center gap-1">
            {LINKS.map((l) => {
              const on = l.href === '/' ? path === '/' : path.startsWith(l.href);
              return (
                <Link key={l.href} href={l.href} aria-current={on ? 'page' : undefined}
                  className={`relative px-4 min-h-[44px] inline-flex items-center rounded-2xl text-[15px] font-bold transition-colors ${on ? 'text-brand-dark bg-brand-tint' : 'text-muted hover:text-ink hover:bg-surface/70'}`}>{l.label}</Link>
              );
            })}
          </nav>

          <div className="hidden lg:flex items-center gap-2.5"><ThemeToggle /><NavBoxes /></div>
          <div className="lg:hidden flex items-center gap-2"><ThemeToggle /><button className="w-11 h-11 rounded-xl bg-surface/80 border border-line flex items-center justify-center" onClick={() => setOpen(true)} aria-label="Buka menu"><Icon name="menu" /></button></div>
        </div>
      </header>

      {open && (
        <div className="fade lg:hidden fixed inset-0 z-50 bg-[rgba(6,54,59,.6)] backdrop-blur-sm" onClick={() => setOpen(false)}>
          <div className="slidein ml-auto w-[320px] max-w-[88vw] h-full bg-surface p-5 overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2.5"><Logo size={36} /><span className="font-display text-xl font-extrabold">{BRAND.name}</span></div>
              <button onClick={() => setOpen(false)} aria-label="Tutup menu" className="w-10 h-10 rounded-xl hover:bg-canvas flex items-center justify-center"><Icon name="x" /></button>
            </div>
            <nav className="grid gap-1.5 mb-6">
              {LINKS.map((l) => (
                <Link key={l.href} href={l.href} className={`flex items-center gap-3 min-h-[52px] px-3 rounded-2xl font-bold ${path === l.href ? 'bg-brand-tint text-brand-dark' : 'hover:bg-canvas'}`}>
                  <span className="w-9 h-9 rounded-xl bg-canvas flex items-center justify-center text-brand-dark"><Icon name={l.icon} size={19} /></span>{l.label}
                </Link>
              ))}
            </nav>
            <NavBoxes stacked onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      <main className="flex-1">{children}</main>

      {path !== '/daftar-pic' && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 p-3 bg-surface/90 backdrop-blur-xl border-t border-line">
          <Link href="/daftar-pic" className="btn-primary w-full !min-h-[50px]"><Icon name="school" size={19} />Daftar PIC Sekolah</Link>
        </div>
      )}

      <footer className="relative overflow-hidden text-white mt-0 pb-24 lg:pb-0" style={{ background: 'linear-gradient(170deg,#0A4F55 0%,#06363B 60%,#04282C 100%)' }}>
        <div className="absolute inset-0 dots pointer-events-none" aria-hidden="true" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-16 pb-8">
          <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div>
              <div className="flex items-center gap-3"><Logo size={46} /><span className="font-display text-3xl font-extrabold">{BRAND.name}</span></div>
              <p className="mt-3 font-semibold text-[#E6F4F2]">{BRAND.full}</p>
              <p className="mt-2 text-[#9FCBC8] max-w-sm leading-relaxed">Absensi, nilai, dan kabar ke orang tua dalam satu aplikasi yang ramah untuk guru, kepala sekolah, dan admin.</p>
            </div>
            <FooterCol title="Jelajahi" items={[['/', 'Beranda'], ['/tampilan', 'Tampilan aplikasi'], ['/keunggulan', 'Keunggulan'], ['/faq', 'Pertanyaan umum']]} />
            <FooterCol title="Untuk sekolah" items={[['/daftar-pic', 'Daftar PIC Sekolah'], ['/login', `Masuk Aplikasi ${BRAND.name}`]]} />
            <div>
              <h3 className="font-display font-extrabold text-lg mb-3">Prinsip kami</h3>
              <ul className="space-y-2.5 text-sm text-[#CFE6E4]">
                {[['shield', 'Data tiap sekolah terpisah'], ['bell', 'Pesan hanya untuk siswa alpa'], ['check', 'Koreksi tercatat dan beralasan']].map(([ic, t]) => (
                  <li key={t} className="flex items-center gap-2.5"><span className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center text-accent"><Icon name={ic} size={16} /></span>{t}</li>
                ))}
              </ul>
            </div>
          </div>
          <div className="mt-12 pt-6 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 text-sm text-[#9FCBC8]">
            <span>© {new Date().getFullYear()} {BRAND.name}. Seluruh hak dilindungi.</span>
            <span>Dibuat untuk sekolah di Indonesia</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FooterCol({ title, items }: { title: string; items: [string, string][] }) {
  return (
    <div>
      <h3 className="font-display font-extrabold text-lg mb-3">{title}</h3>
      <ul className="space-y-2.5">{items.map(([h, t]) => <li key={h}><Link href={h} className="text-[#CFE6E4] hover:text-accent transition-colors inline-flex items-center gap-1.5">{t}</Link></li>)}</ul>
    </div>
  );
}
