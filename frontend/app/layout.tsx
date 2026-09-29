import type { Metadata } from 'next';
import './globals.css';
import { Toaster } from 'sonner';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import PromotionalModal from '@/components/shared/PromotionalModal';

export const metadata: Metadata = {
  title: {
    default: 'TaraHarAutsav — Luxury Stays, Cultural Events & Curated Boutique',
    template: '%s | TaraHarAutsav',
  },
  description:
    'Experience world-class hospitality, extraordinary suites, unforgettable events, and curated artisanal products — inspired by the global luxury resort standard.',
  keywords: ['luxury hotel booking', 'crockfords', 'resort stays', 'events', 'nepal', 'travel', 'taraharautsav'],
  openGraph: {
    type:     'website',
    locale:   'en_US',
    url:      'https://taraharautsav.com',
    title:    'TaraHarAutsav — Resort & Experiences',
    description: 'Luxury Stays, Cultural Events & Curated Boutique',
    siteName: 'TaraHarAutsav',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans antialiased bg-[#FAF8F5] text-[#181716]">
        <Navbar />
        <main className="min-h-screen">{children}</main>
        <Footer />
        <PromotionalModal />
        <Toaster richColors position="bottom-right" />
      </body>
    </html>
  );
}
