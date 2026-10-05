'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import AdSenseUnit from '@/components/ads/AdSenseUnit';

const FOOTER_SECTIONS = [
  {
    title: 'Celebration Venues',
    links: [
      { label: 'Party Palaces & Banquets', href: '/hotels' },
      { label: 'Grand Banquet Halls', href: '/hotels?type=Banquet+Hall' },
      { label: 'Marriage Palaces & Mandaps', href: '/hotels?type=Marriage+Palace' },
      { label: 'Open Celebration Lawns', href: '/hotels?type=Open+Celebration+Lawn' },
    ],
  },
  {
    title: 'Experiences',
    links: [
      { label: 'Upcoming Festivals', href: '/events' },
      { label: 'Live Concerts & Arts', href: '/events?category=Music' },
      { label: 'Community Voting', href: '/voting' },
      { label: 'Artisan Boutique', href: '/shop' },
    ],
  },
  {
    title: 'Guest Privileges',
    links: [
      { label: 'My Bookings', href: '/account/bookings' },
      { label: 'Digital Passes', href: '/account/tickets' },
      { label: 'Order History', href: '/account/orders' },
      { label: 'Host Profile', href: '/account/profile' },
    ],
  },
  {
    title: 'About KrazyNepal',
    links: [
      { label: 'Our Story', href: '/about' },
      { label: 'Celebration Support', href: '/contact' },
      { label: 'Privacy Policy', href: '/privacy' },
      { label: 'Terms of Service', href: '/terms' },
    ],
  },
];

export default function Footer() {
  const pathname = usePathname();

  if (pathname?.startsWith('/admin')) {
    return null;
  }

  const isRestrictedPage =
    pathname?.startsWith('/checkout') ||
    pathname?.startsWith('/cart') ||
    pathname?.startsWith('/login') ||
    pathname?.startsWith('/register') ||
    pathname?.startsWith('/account') ||
    pathname?.startsWith('/tickets');

  const hasAdSense = Boolean(process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID);
  const isDev = process.env.NODE_ENV === 'development';

  return (
    <>
      {!isRestrictedPage && (hasAdSense || isDev) && (
        <div className="bg-[#FAF8F5] py-2 border-t border-[#E6E1D8]">
          <div className="max-w-7xl mx-auto px-6 sm:px-8">
            <AdSenseUnit
              slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_FOOTER_BANNER}
              format="horizontal"
              className="my-2"
            />
          </div>
        </div>
      )}
      <footer className="bg-[#0E0F12] text-[#E6E1D8] border-t border-white/10 pt-16 sm:pt-24 pb-12">
      <div className="max-w-7xl mx-auto px-6 sm:px-8">
        {/* Top Newsletter & Hospitality Statement */}
        <div className="pb-16 mb-16 border-b border-white/10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
          <div className="lg:col-span-7 space-y-4">
            <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.25em] font-medium text-[#C5A059] block">
              The Premier Celebration &amp; Cultural Standard
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-light text-white leading-tight">
              An unforgettable sanctuary of festivals, celebration venues, and community.
            </h2>
            <p className="text-white/60 text-xs sm:text-sm font-light leading-relaxed max-w-xl">
              Krazy Nepal brings together grand party palaces and banquet halls, vibrant community festivals, transparent public voting, and handcrafted regional treasures.
            </p>
          </div>

          <div className="lg:col-span-5 bg-white/[0.03] border border-white/10 p-6 rounded-[2px]">
            <p className="font-serif text-lg text-white font-normal mb-1">
              The Krazy Nepal Gazette
            </p>
            <p className="text-white/50 text-xs font-light mb-4">
              Receive wedding venue promotions, festival lineups, and priority reservation notices.
            </p>
            <form onSubmit={(e) => e.preventDefault()} className="flex gap-2">
              <input
                type="email"
                placeholder="Enter your email address"
                className="bg-black/40 border border-white/20 focus:border-[#C5A059] text-white text-xs px-3.5 py-3 outline-none flex-1 font-light placeholder-white/30 rounded-[2px]"
              />
              <button
                type="submit"
                className="btn-resort-primary py-3 px-5 text-[10px] shrink-0"
              >
                Join
              </button>
            </form>
          </div>
        </div>

        {/* Links Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-8 sm:gap-10 pb-16">
          {/* Brand Column */}
          <div className="col-span-2 md:col-span-4 lg:col-span-1 space-y-4">
            <Link href="/" className="inline-block">
              <span className="font-serif text-2xl text-white tracking-[0.08em] block">
                KRAZY NEPAL
              </span>
              <span className="text-[9px] tracking-[0.25em] uppercase text-[#C5A059] font-medium">
                Celebrations &amp; Festivals
              </span>
            </Link>
            <p className="text-white/50 text-xs font-light leading-relaxed max-w-xs">
              Nepal's premier celebration and event platform. Verified banquet halls, party palaces, festival ticketing, and artisanal crafts.
            </p>
            <div className="pt-2 flex items-center gap-3">
              {['Facebook', 'Instagram', 'X', 'LinkedIn'].map((network) => (
                <span
                  key={network}
                  className="w-8 h-8 rounded-[2px] border border-white/15 text-white/50 hover:text-[#C5A059] hover:border-[#C5A059] text-xs flex items-center justify-center transition-colors cursor-pointer"
                >
                  {network[0]}
                </span>
              ))}
            </div>
          </div>

          {/* Section columns */}
          {FOOTER_SECTIONS.map((section) => (
            <div key={section.title} className="space-y-4">
              <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.22em] text-[#C5A059] font-semibold">
                {section.title}
              </p>
              <ul className="space-y-2.5">
                {section.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-white/60 hover:text-white text-xs sm:text-sm font-light transition-colors duration-200 block"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom Bar: Copyright & Legal */}
        <div className="pt-8 border-t border-white/10 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-white/40 font-light">
          <p>
            © {new Date().getFullYear()} Krazy Nepal Celebrations &amp; Festivals. All rights reserved.
          </p>
          <div className="flex items-center gap-6 text-[11px] tracking-wider uppercase">
            <Link href="/privacy" className="hover:text-white/80 transition-colors">
              Privacy Policy
            </Link>
            <span className="text-white/20">·</span>
            <Link href="/terms" className="hover:text-white/80 transition-colors">
              Terms of Agreement
            </Link>
            <span className="text-white/20">·</span>
            <Link href="/contact" className="hover:text-white/80 transition-colors">
              Venue Helpdesk
            </Link>
          </div>
        </div>
      </div>
    </footer>
    </>
  );
}
