import type { MetadataRoute } from 'next';
import { BRAND } from '@/lib/brand';

export default function manifest(): MetadataRoute.Manifest {
  return {
    "name": BRAND.name,
    "short_name": BRAND.name,
    "description": "Absensi dan akademik sekolah",
    "lang": "id",
    "start_url": "/dashboard",
    "scope": "/",
    "display": "standalone",
    "background_color": "#F3F7F6",
    "theme_color": "#0A4F55",
    "icons": [
      { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
      { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
      { "src": "/icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
    ]
  };
}
