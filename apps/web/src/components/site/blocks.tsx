'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon } from '../icons';
import { NavBoxes } from './site-shell';
import { BRAND } from '@/lib/brand';
import { Reveal } from './reveal';

export function SectionHead({ title, sub, center = true, light = false }: { title: string; sub?: string; center?: boolean; light?: boolean }) {
  return (
    <div className={`max-w-3xl ${center ? 'mx-auto text-center' : ''} mb-12`}>
      <h2 className={`font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.08] ${light ? 'text-white' : ''}`}>{title}</h2>
      {sub && <p className={`mt-4 text-lg leading-relaxed ${light ? 'text-[#CFE6E4]' : 'text-muted'}`}>{sub}</p>}
    </div>
  );
}

export const Wrap = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <div className={`max-w-7xl mx-auto px-4 sm:px-6 ${className}`}>{children}</div>
);

const TONE = {
  teal: 'linear-gradient(135deg,#14958F,#0A5F63)',
  amber: 'linear-gradient(135deg,#FFC15C,#F5A524)',
  blue: 'linear-gradient(135deg,#5B86EA,#2F5FD0)',
  red: 'linear-gradient(135deg,#E5655C,#C23A32)',
  violet: 'linear-gradient(135deg,#8A6BD6,#6B4F9E)',
  ink: 'linear-gradient(135deg,#2E5B60,#0A4F55)',
};
export type Tone = keyof typeof TONE;

export function IconTile({ name, tone = 'teal', size = 52 }: { name: string; tone?: Tone; size?: number }) {
  return (
    <span className="inline-flex items-center justify-center rounded-[18px] shadow-soft shrink-0" style={{ width: size, height: size, background: TONE[tone], color: tone === 'amber' ? '#3B2800' : '#fff' }}>
      <Icon name={name} size={Math.round(size * 0.46)} />
    </span>
  );
}

export function FeatureCard({ icon, title, text, tone = 'teal', href, delay = 0 }: { icon: string; title: string; text: string; tone?: Tone; href?: string; delay?: number }) {
  const body = (
    <div className="card card-hover h-full relative overflow-hidden group">
      <span className="absolute -right-10 -top-10 w-32 h-32 rounded-full opacity-[.07] transition-transform duration-500 group-hover:scale-150" style={{ background: TONE[tone] }} aria-hidden="true" />
      <IconTile name={icon} tone={tone} />
      <h3 className="font-display text-xl font-extrabold mt-5">{title}</h3>
      <p className="text-muted mt-2 leading-relaxed">{text}</p>
      {href && <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-brand">Pelajari <Icon name="arrowup" size={15} /></span>}
    </div>
  );
  return <Reveal delay={delay} className="h-full">{href ? <Link href={href} className="block h-full">{body}</Link> : body}</Reveal>;
}

export function Checklist({ items, tone = 'teal' }: { items: string[]; tone?: 'teal' | 'light' }) {
  return (
    <ul className="space-y-3">
      {items.map((t) => (
        <li key={t} className="flex items-start gap-3">
          <span className={`mt-0.5 w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${tone === 'light' ? 'bg-accent text-accent-ink' : 'bg-brand-tint text-brand-dark'}`}><Icon name="check" size={15} stroke={2.6} /></span>
          <span className={tone === 'light' ? 'text-[#E6F4F2]' : ''}>{t}</span>
        </li>
      ))}
    </ul>
  );
}

/** Baris fitur: teks di satu sisi, tampilan contoh di sisi lain (bergantian). */
export function ShowRow({ id, icon, tone = 'teal', title, text, points, flip, children }: { id?: string; icon: string; tone?: Tone; title: string; text: string; points: string[]; flip?: boolean; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28 py-14 sm:py-20">
      <Wrap>
        <div className={`grid lg:grid-cols-2 gap-10 lg:gap-16 items-center`}>
          <Reveal className={flip ? 'lg:order-2' : ''}>
            <IconTile name={icon} tone={tone} size={60} />
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight mt-6 leading-tight">{title}</h2>
            <p className="text-muted text-lg mt-4 leading-relaxed">{text}</p>
            <div className="mt-6"><Checklist items={points} /></div>
          </Reveal>
          <Reveal delay={120} className={flip ? 'lg:order-1' : ''}>{children}</Reveal>
        </div>
      </Wrap>
    </section>
  );
}

export function CtaBand({ title = 'Siap membuat absensi sekolah Anda lebih ringan?', text = 'Daftarkan PIC sekolah Anda. Setelah itu kami hubungi untuk menyiapkan akun dan data awal. Atau, bila sekolah Anda sudah terdaftar, langsung masuk ke aplikasi.' }: { title?: string; text?: string }) {
  return (
    <section className="py-16 sm:py-24">
      <Wrap>
        <div className="relative overflow-hidden rounded-[40px] text-white p-8 sm:p-14 shadow-lift" style={{ background: 'linear-gradient(135deg,#0E7C7B 0%,#0A4F55 55%,#06363B 100%)' }}>
          <div className="absolute inset-0 grid-lines opacity-70" aria-hidden="true" />
          <div className="blob absolute -top-24 -right-16 w-96 h-96 rounded-full bg-accent/35 blur-3xl" aria-hidden="true" />
          <div className="blob absolute -bottom-32 -left-10 w-96 h-96 rounded-full bg-[#14958F]/60 blur-3xl" style={{ animationDelay: '-6s' }} aria-hidden="true" />
          <div className="relative grid lg:grid-cols-[1.4fr_1fr] gap-10 items-center">
            <div>
              <h2 className="font-display text-3xl sm:text-5xl font-extrabold leading-[1.08] tracking-tight">{title}</h2>
              <p className="mt-4 text-lg text-[#CFE6E4] max-w-xl leading-relaxed">{text}</p>
            </div>
            <div className="rounded-[28px] glass p-5">
              <p className="font-bold mb-3 flex items-center gap-2"><Icon name="sparkle" size={18} className="text-accent" />Mulai dari sini</p>
              <NavBoxes stacked />
              <p className="text-xs text-[#9FCBC8] mt-3">Pendaftaran PIC gratis dan tidak mengikat.</p>
            </div>
          </div>
        </div>
      </Wrap>
    </section>
  );
}

export function PageHero({ icon, title, sub, chips, children }: { icon: string; title: string; sub: string; chips?: { icon: string; label: string; href?: string }[]; children?: ReactNode }) {
  return (
    <section className="relative overflow-hidden pt-10 sm:pt-16 pb-12 sm:pb-20">
      <div className="blob absolute -top-24 right-[-6rem] w-[28rem] h-[28rem] rounded-full bg-brand-tint blur-3xl" aria-hidden="true" />
      <div className="blob absolute top-40 -left-24 w-80 h-80 rounded-full bg-accent-soft blur-3xl" style={{ animationDelay: '-7s' }} aria-hidden="true" />
      <Wrap className="relative">
        <div className="grid lg:grid-cols-[1.2fr_1fr] gap-12 items-center">
          <div>
            <div className="rise inline-flex items-center gap-2 rounded-full bg-surface/80 border border-white shadow-soft pl-2 pr-4 py-1.5 text-sm font-bold text-brand-dark"><IconTile name={icon} size={30} /> {BRAND.name}</div>
            <h1 className="rise font-display text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.04] mt-5" style={{ animationDelay: '80ms' }}>{title}</h1>
            <p className="rise text-lg sm:text-xl text-muted mt-5 max-w-2xl leading-relaxed" style={{ animationDelay: '160ms' }}>{sub}</p>
            {chips && (
              <div className="rise mt-7 flex flex-wrap gap-2.5" style={{ animationDelay: '240ms' }}>
                {chips.map((c) => {
                  const inner = <><Icon name={c.icon} size={16} />{c.label}</>;
                  const cls = 'inline-flex items-center gap-2 rounded-full bg-surface border border-line px-3.5 py-2 text-sm font-bold shadow-soft transition hover:-translate-y-0.5 hover:border-brand';
                  return c.href ? <a key={c.label} href={c.href} className={cls}>{inner}</a> : <span key={c.label} className={cls}>{inner}</span>;
                })}
              </div>
            )}
          </div>
          <div className="rise hidden lg:block" style={{ animationDelay: '200ms' }}>{children}</div>
        </div>
      </Wrap>
    </section>
  );
}
