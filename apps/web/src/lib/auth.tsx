'use client';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { api, post } from './api';

/** Halaman situs publik: tidak perlu (dan tidak boleh memaksa) sesi login. */
export const PUBLIC_PATHS = ['/', '/tampilan', '/keunggulan', '/faq', '/daftar-pic'];

export type Role = 'PLATFORM_ADMIN' | 'ADMIN' | 'KEPSEK' | 'GURU' | 'SISWA';
export interface Me {
  user: { id: string; fullName: string; email: string; role: Role; teacherId: string | null; mustChangePassword: boolean; support?: boolean };
  school: { name: string; timezone: string } | null;
  homeroom: { classId: string; className: string } | null;
  /** Pengingat masa layanan (hanya admin/kepsek, hanya bila sudah mendekati/lewat jatuh tempo). */
  service?: { endsAt: string; daysLeft: number; state: string; level: 'info' | 'warn' | 'danger' } | null;
}
interface Ctx { me: Me | null; loading: boolean; logout: () => Promise<void>; refresh: () => Promise<void> }

const AuthCtx = createContext<Ctx>({ me: null, loading: true, logout: async () => {}, refresh: async () => {} });
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try { setMe(await api<Me>('/auth/me')); } catch { setMe(null); } finally { setLoading(false); }
  }, []);
  const pathname = usePathname();
  useEffect(() => {
    if (PUBLIC_PATHS.includes(pathname)) { setLoading(false); return; }
    if (!me) refresh();
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  const logout = useCallback(async () => {
    await post('/auth/logout').catch(() => {});
    setMe(null);
    location.href = '/login';
  }, []);

  return <AuthCtx.Provider value={{ me, loading, logout, refresh }}>{children}</AuthCtx.Provider>;
}

/** Navigasi per role. Menyembunyikan menu hanyalah kenyamanan: keamanan ada di backend. */
export interface NavItem { href: string; label: string; icon: string }
export function navFor(me: Me): { main: NavItem[]; wali: NavItem[] } {
  const r = me.user.role;
  const wali: NavItem[] = me.homeroom && r === 'GURU' ? [
    { href: '/wali-kelas/absensi-harian', label: 'Absensi harian', icon: 'check' },
    { href: '/wali-kelas/rekap', label: 'Rekap kelas', icon: 'users' },
  ] : [];
  if (r === 'PLATFORM_ADMIN') return { main: [
    { href: '/platform', label: 'Ringkasan', icon: 'home' }, { href: '/platform/sekolah', label: 'Sekolah', icon: 'building' },
    { href: '/platform/pendaftar', label: 'Pendaftar', icon: 'list' }, { href: '/platform/pengaturan', label: 'Paket & log', icon: 'gear' },
  ], wali: [] };
  if (r === 'GURU') return { main: [
    { href: '/dashboard', label: 'Dasbor', icon: 'home' }, { href: '/jadwal', label: 'Jadwal mengajar', icon: 'cal' },
    { href: '/nilai', label: 'Penilaian', icon: 'doc' }, { href: '/laporan', label: 'Laporan', icon: 'chart' },
  ], wali };
  if (r === 'KEPSEK') return { main: [
    { href: '/dashboard', label: 'Dasbor', icon: 'home' }, { href: '/laporan', label: 'Laporan', icon: 'chart' },
    { href: '/admin/absensi-guru', label: 'Absensi guru', icon: 'check' }, { href: '/admin/wali-kelas', label: 'Wali kelas', icon: 'users' },
    { href: '/admin/jadwal', label: 'Jadwal', icon: 'cal' }, { href: '/admin/notifikasi', label: 'Notifikasi', icon: 'chat' },
  ], wali: [] };
  return { main: [
    { href: '/dashboard', label: 'Dasbor', icon: 'home' }, { href: '/admin/guru', label: 'Guru', icon: 'users' }, { href: '/admin/siswa', label: 'Siswa', icon: 'users' },
    { href: '/admin/akademik', label: 'Akademik', icon: 'doc' }, { href: '/admin/jadwal', label: 'Jadwal', icon: 'cal' }, { href: '/admin/wali-kelas', label: 'Wali kelas', icon: 'users' },
    { href: '/admin/absensi-guru', label: 'Absensi guru', icon: 'check' }, { href: '/laporan', label: 'Laporan', icon: 'chart' },
    { href: '/admin/notifikasi', label: 'Notifikasi', icon: 'chat' }, { href: '/admin/pengaturan', label: 'Pengaturan', icon: 'gear' },
  ], wali: [] };
}
