import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/', name: 'Texugo Motion Studio Pro', short_name: 'Texugo Motion', lang: 'pt-BR',
    start_url: '/', scope: '/', display: 'standalone', background_color: '#0B0D10', theme_color: '#0B0D10',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
