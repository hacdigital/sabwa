'use client';
import { useEffect, useState } from 'react';
import { Icon } from './icons';

export type ThemeChoice = 'light' | 'dark';
const KEY = 'sabwa-theme';

/** Dijalankan sebelum halaman tampil (di <head>) agar tidak berkedip: pakai pilihan tersimpan, jika tidak ada ikuti pengaturan perangkat. */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('${KEY}');if(!t){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.classList.toggle('dark',t==='dark');document.documentElement.style.colorScheme=t;}catch(e){}})();`;

export function useTheme() {
  const [theme, setTheme] = useState<ThemeChoice>('light');
  useEffect(() => { setTheme(document.documentElement.classList.contains('dark') ? 'dark' : 'light'); }, []);
  const apply = (t: ThemeChoice) => {
    document.documentElement.classList.toggle('dark', t === 'dark');
    document.documentElement.style.colorScheme = t;
    try { localStorage.setItem(KEY, t); } catch { /* penyimpanan diblokir: tema tetap berlaku untuk sesi ini */ }
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', t === 'dark' ? '#061A1C' : '#0A4F55');
    setTheme(t);
  };
  return { theme, toggle: () => apply(theme === 'dark' ? 'light' : 'dark') };
}

/** Tombol ganti tema terang/gelap. `onDark` untuk dipakai di atas latar gelap (sidebar, header mobile). */
export function ThemeToggle({ onDark, className = '' }: { onDark?: boolean; className?: string }) {
  const { theme, toggle } = useTheme();
  const dark = theme === 'dark';
  return (
    <button type="button" onClick={toggle} aria-label={dark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'} title={dark ? 'Mode terang' : 'Mode gelap'}
      className={`w-11 h-11 rounded-2xl flex items-center justify-center transition active:scale-95 ${onDark ? 'text-white hover:bg-white/15' : 'bg-surface/80 border border-line text-ink hover:border-brand'} ${className}`}>
      <Icon name={dark ? 'sun' : 'moon'} size={20} />
    </button>
  );
}
