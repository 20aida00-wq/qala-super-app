import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { QalaProvider } from '@/context/QalaContext';

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin', 'cyrillic', 'cyrillic-ext'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'QALA — Экспресс-доставка еды, продуктов, цветов и лекарств в г. Абай',
    template: '%s | QALA Super App',
  },
  description:
    'QALA — городской Super App быстрой доставки еды из ресторанов, свежих продуктов за 15 минут, спешелти кофе, цветов, лекарств и повседневных товаров в г. Абай.',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/icons/qala-icon.svg?v=3', type: 'image/svg+xml' },
      { url: '/favicon.ico?v=3', sizes: 'any' },
      { url: '/icons/icon-192.png?v=3', sizes: '192x192', type: 'image/png' },
    ],
    shortcut: ['/favicon.ico?v=3'],
    apple: [{ url: '/icons/apple-touch-icon.png?v=3', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'QALA',
  },
  openGraph: {
    title: 'QALA — Городской Super App экспресс-доставки',
    description:
      'Рестораны, продукты за 15 минут, кофе, букеты и аптека с оплатой Kaspi Pay и live-трекингом курьера.',
    type: 'website',
    locale: 'ru_KZ',
    siteName: 'QALA',
  },
};

export const viewport: Viewport = {
  themeColor: '#FAF8F5',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru" className={inter.variable}>
      <body className="min-h-dvh bg-[#FAF8F5] text-[#141414] antialiased">
        <QalaProvider>{children}</QalaProvider>
      </body>
    </html>
  );
}
