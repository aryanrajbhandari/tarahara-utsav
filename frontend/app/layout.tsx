import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Toaster } from 'sonner';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import PromotionalModal from '@/components/shared/PromotionalModal';
import WhatsAppFloatingWidget from '@/components/shared/WhatsAppFloatingWidget';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  metadataBase: new URL('https://krazynepal.com'),
  title: {
    default: 'KrazyNepal — Grand Party Palaces, Cultural Events & Celebrations',
    template: '%s | KrazyNepal',
  },
  description:
    'Experience premier party palaces, banquet halls, unforgettable celebrations, live voting contests, and curated artisanal boutique products.',
  keywords: ['party palace booking', 'banquet hall nepal', 'wedding venues', 'cultural events', 'voting contest', 'krazynepal'],
  icons: {
    icon: '/logo.png',
    shortcut: '/logo.png',
    apple: '/logo.png',
  },
  openGraph: {
    type:     'website',
    locale:   'en_US',
    url:      'https://krazynepal.com',
    title:    'KrazyNepal — Grand Party Palaces & Celebrations',
    description: 'Premier Party Palaces, Cultural Events & Curated Boutique',
    siteName: 'KrazyNepal',
    images: [
      {
        url: '/images/logo.png',
        width: 1024,
        height: 1024,
        alt: 'Krazy Nepal Official Logo',
      },
    ],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className="overflow-x-hidden">
      <body className="font-sans antialiased bg-[#FAF8F5] text-[#181716] overflow-x-hidden w-full max-w-full">
        <Navbar />
        <main className="min-h-screen w-full max-w-full overflow-x-hidden">{children}</main>
        <Footer />
        <PromotionalModal />
        <WhatsAppFloatingWidget />
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
