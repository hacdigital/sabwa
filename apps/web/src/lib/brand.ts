const name = process.env.NEXT_PUBLIC_APP_NAME || 'SABWA';

export const BRAND = {
  name,
  full: process.env.NEXT_PUBLIC_APP_FULL_NAME || (name === 'SABWA' ? 'Sistem Absensi Berbasis WhatsApp' : 'Absensi dan penilaian sekolah'),
  tagline: 'Absensi sekolah yang rampung cepat, dan orang tua tetap terkabar.',
};
