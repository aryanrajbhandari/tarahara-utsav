import type { Metadata } from 'next';
import './globals.css';
import { Toaster } from 'sonner';
import Script from 'next/script';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import PromotionalModal from '@/components/shared/PromotionalModal';

export const metadata: Metadata = {
  title: {
    default: 'KrazyNepal — Grand Party Palaces, Cultural Events & Celebrations',
    template: '%s | KrazyNepal',
  },
  description:
    'Experience premier party palaces, banquet halls, unforgettable celebrations, live voting contests, and curated artisanal boutique products.',
  keywords: ['party palace booking', 'banquet hall nepal', 'wedding venues', 'cultural events', 'voting contest', 'krazynepal'],
  openGraph: {
    type:     'website',
    locale:   'en_US',
    url:      'https://krazynepal.com',
    title:    'KrazyNepal — Grand Party Palaces & Celebrations',
    description: 'Premier Party Palaces, Cultural Events & Curated Boutique',
    siteName: 'KrazyNepal',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const adsenseClientId = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID;

  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans antialiased bg-[#FAF8F5] text-[#181716]">
        {adsenseClientId && (
          <Script
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseClientId}`}
            crossOrigin="anonymous"
            strategy="afterInteractive"
          />
        )}
        <Navbar />
        <main className="min-h-screen">{children}</main>
        <Footer />
        <PromotionalModal />
        <Toaster richColors position="bottom-right" />
      </body>
    </html>
  );
}
