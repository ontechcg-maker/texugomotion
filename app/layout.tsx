import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Texugo Motion Studio Pro',
  description: 'Estúdio de direção criativa e produção audiovisual.',
  appleWebApp: { capable: true, title: 'Texugo Motion', statusBarStyle: 'black-translucent' },
  icons: { icon: '/icon-192.png', apple: '/apple-touch-icon.png' },
};
export const viewport: Viewport = { themeColor: '#0B0D10' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
