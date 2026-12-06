import type { Config } from 'tailwindcss';

// Design tokens EduAttend: teal sekolah + aksen kuning stabilo.
const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Warna permukaan mengikuti tema (variabel CSS di globals.css): terang dan gelap.
        ink: 'rgb(var(--ink) / <alpha-value>)', muted: 'rgb(var(--muted) / <alpha-value>)', canvas: 'rgb(var(--canvas) / <alpha-value>)',
        line: 'rgb(var(--line) / <alpha-value>)', surface: 'rgb(var(--surface) / <alpha-value>)',
        brand: { DEFAULT: '#0E7C7B', hover: '#0A6665', dark: '#0A4F55', deep: '#06363B', soft: 'rgb(var(--brand-soft) / <alpha-value>)', tint: 'rgb(var(--brand-tint) / <alpha-value>)' },
        accent: { DEFAULT: '#F5A524', ink: '#3B2800', soft: 'rgb(var(--accent-soft) / <alpha-value>)' },
        st: { hadir: '#0E7C7B', sakit: '#2F5FD0', izin: '#F5A524', alpa: '#C23A32' },
      },
      fontFamily: {
        sans: ['var(--font-jakarta)', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'var(--font-jakarta)', 'system-ui', 'sans-serif'],
      },
      borderRadius: { xl2: '20px', xl3: '26px' },
      boxShadow: {
        soft: '0 1px 0 rgba(255,255,255,.9) inset, 0 12px 32px -14px rgba(6,54,59,.22)',
        lift: '0 1px 0 rgba(255,255,255,.9) inset, 0 22px 44px -16px rgba(6,54,59,.32)',
        glow: '0 10px 30px -8px rgba(14,124,123,.55)',
        amber: '0 10px 28px -8px rgba(245,165,36,.65)',
      },
    },
  },
  plugins: [],
};
export default config;
