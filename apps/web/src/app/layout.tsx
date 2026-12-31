import { BRAND } from '@/lib/brand';

import type { Metadata, Viewport } from 'next';
import type { CSSProperties } from 'react';

import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/bricolage-grotesque';

import './globals.css';

import { AuthProvider } from '@/lib/auth';
import { ToastProvider } from '@/components/ui';
import { SwRegister } from '@/components/sw-register';
import { THEME_INIT_SCRIPT } from '@/components/theme';

const fontVariables = {
  '--font-jakarta': '"Plus Jakarta Sans Variable"',
  '--font-display': '"Bricolage Grotesque Variable"',
} as CSSProperties;

export const metadata: Metadata = {
  title: {
    default: BRAND.name,
    template: `%s · ${BRAND.name}`,
  },
  description:
    'Absensi dan penilaian sekolah dengan kabar otomatis ke orang tua.',
  icons: {
    icon: '/icons/icon.svg',
    apple: '/icons/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  themeColor: [
    {
      media: '(prefers-color-scheme: light)',
      color: '#0A4F55',
    },
    {
      media: '(prefers-color-scheme: dark)',
      color: '#061A1C',
    },
  ],
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="id"
      style={fontVariables}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: THEME_INIT_SCRIPT,
          }}
        />
      </head>

      <body>
        <AuthProvider>
          <ToastProvider>{children}</ToastProvider>
        </AuthProvider>

        <SwRegister />
      </body>
    </html>
  );
}
