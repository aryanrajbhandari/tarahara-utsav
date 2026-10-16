'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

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

const SOCIAL_LINKS = [
  {
    name: 'Facebook',
    href: 'https://www.facebook.com/search/top?q=krazynepal',
    icon: (
      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
        <path fillRule="evenodd" d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" clipRule="evenodd" />
      </svg>
    ),
  },
  {
    name: 'Instagram',
    href: 'https://www.instagram.com/gurung_solti_official/',
    icon: (
      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
        <path fillRule="evenodd" d="M12.315 2c2.43 0 2.784.013 3.808.06 1.064.049 1.791.218 2.427.465a4.902 4.902 0 011.772 1.153 4.902 4.902 0 011.153 1.772c.247.636.416 1.363.465 2.427.048 1.067.06 1.407.06 4.123v.08c0 2.643-.012 2.987-.06 4.043-.049 1.064-.218 1.791-.465 2.427a4.902 4.902 0 01-1.153 1.772 4.902 4.902 0 01-1.772 1.153c-.636.247-1.363.416-2.427.465-1.067.048-1.407.06-4.123.06h-.08c-2.643 0-2.987-.012-4.043-.06-1.064-.049-1.791-.218-2.427-.465a4.902 4.902 0 01-1.772-1.153 4.902 4.902 0 01-1.153-1.772c-.247-.636-.416-1.363-.465-2.427-.047-1.024-.06-1.379-.06-3.808v-.63c0-2.43.013-2.784.06-3.808.049-1.064.218-1.791.465-2.427a4.902 4.902 0 011.153-1.772A4.902 4.902 0 015.45 2.525c.636-.247 1.363-.416 2.427-.465C8.901 2.013 9.256 2 11.685 2h.63zm-.081 1.802h-.468c-2.456 0-2.784.011-3.807.058-.975.045-1.504.207-1.857.344-.467.182-.8.398-1.15.748-.35.35-.566.683-.748 1.15-.137.353-.3.882-.344 1.857-.047 1.023-.058 1.351-.058 3.807v.468c0 2.456.011 2.784.058 3.807.045.975.207 1.504.344 1.857.182.466.399.8.748 1.15.35.35.683.566 1.15.748.353.137.882.3 1.857.344 1.054.048 1.37.058 4.041.058h.08c2.597 0 2.917-.01 3.96-.058.976-.045 1.505-.207 1.858-.344.466-.182.8-.398 1.15-.748.35-.35.566-.683.748-1.15.137-.353.3-.882.344-1.857.048-1.055.058-1.37.058-4.041v-.08c0-2.597-.01-2.917-.058-3.96-.045-.976-.207-1.505-.344-1.858a3.097 3.097 0 00-.748-1.15 3.098 3.098 0 00-1.15-.748c-.353-.137-.882-.3-1.857-.344-1.023-.047-1.351-.058-3.807-.058zM12 6.865a5.135 5.135 0 110 10.27 5.135 5.135 0 010-10.27zm0 1.802a3.333 3.333 0 100 6.666 3.333 3.333 0 000-6.666zm5.338-3.205a1.2 1.2 0 110 2.4 1.2 1.2 0 010-2.4z" clipRule="evenodd" />
      </svg>
    ),
  },
  {
    name: 'TikTok',
    href: 'https://www.tiktok.com/@gurungsoltitv?lang=en',
    icon: (
      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M19.589 6.686a4.793 4.793 0 0 1-3.77-4.245V2h-3.445v13.672a2.896 2.896 0 0 1-5.201 1.743l-.068-.102a2.896 2.896 0 0 1 2.373-4.512c.277 0 .544.038.798.11V8.895a6.338 6.338 0 0 0-.798-.05C6.012 8.845 3.2 11.657 3.2 15.122c0 3.466 2.812 6.278 6.277 6.278 3.466 0 6.278-2.812 6.278-6.278V9.064a8.18 8.18 0 0 0 4.908 1.624v-3.45a4.767 4.767 0 0 1-1.074-.552z" />
      </svg>
    ),
  },
];

export default function Footer() {
  const pathname = usePathname();

  if (pathname?.startsWith('/admin')) {
    return null;
  }

  return (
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
            <div className="pt-2">
              <span className="text-[10px] uppercase tracking-[0.2em] text-[#C5A059] font-medium block mb-2.5">
                Connect With Us
              </span>
              <div className="flex items-center gap-2.5 mb-3">
                {SOCIAL_LINKS.map((network) => (
                  <a
                    key={network.name}
                    href={network.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Visit our ${network.name} page`}
                    title={network.name}
                    className="w-8 h-8 rounded-[2px] border border-white/15 text-white/60 hover:text-[#C5A059] hover:border-[#C5A059] hover:bg-white/[0.04] flex items-center justify-center transition-all duration-200"
                  >
                    {network.icon}
                  </a>
                ))}
              </div>
              <div className="space-y-1.5 text-xs text-white/70 font-light pt-1">
                <a
                  href="tel:+9779817302575"
                  className="hover:text-[#C5A059] transition-colors flex items-center gap-1.5"
                >
                  <span className="text-stone-400">📞</span> +977 981-7302575
                </a>
                <a
                  href="mailto:krazynepal9@gmail.com"
                  className="hover:text-[#C5A059] transition-colors flex items-center gap-1.5"
                >
                  <span className="text-stone-400">✉️</span> krazynepal9@gmail.com
                </a>
              </div>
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
  );
}
