import type { Metadata } from 'next';
import './globals.css';
import { Toaster } from 'sonner';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';

export const metadata: Metadata = {
  title: {
    default: 'TaraHarAutsav — Premium Stays, Events & Shop',
    template: '%s | TaraHarAutsav',
  },
  description:
    'Discover extraordinary hotel stays, unforgettable events, and premium curated products — all in one elegant platform.',
  keywords: ['hotel booking', 'events', 'ecommerce', 'nepal', 'travel', 'taraharautsav'],
  openGraph: {
    type:     'website',
    locale:   'en_US',
    url:      'https://taraharautsav.com',
    title:    'TaraHarAutsav',
    description: 'Premium Stays, Events & Shopping',
    siteName: 'TaraHarAutsav',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans antialiased bg-stone-50 text-stone-900">
        <Navbar />
        <main className="min-h-screen">{children}</main>
        <Footer />
        <Toaster richColors position="bottom-right" />
      </body>
    </html>
  );
}
