'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = {
  Explore: [
    { label: 'Hotels',    href: '/hotels'  },
    { label: 'Events',    href: '/events'  },
    { label: 'Shop',      href: '/shop'    },
  ],
  Account: [
    { label: 'My Bookings', href: '/account/bookings' },
    { label: 'My Tickets',  href: '/account/tickets'  },
    { label: 'My Orders',   href: '/account/orders'   },
  ],
  Company: [
    { label: 'About',   href: '/about'   },
    { label: 'Contact', href: '/contact' },
    { label: 'Privacy', href: '/privacy' },
    { label: 'Terms',   href: '/terms'   },
  ],
};

export default function Footer() {
  const pathname = usePathname();

  if (pathname?.startsWith('/admin')) {
    return null;
  }

  return (
    <footer className="bg-stone-900 border-t border-white/5 pt-14 pb-8">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-12">
          {/* Brand */}
          <div className="col-span-2 md:col-span-1">
            <p className="font-serif text-xl text-amber-400 mb-3 tracking-wide">TaraHarAutsav</p>
            <p className="text-white/40 text-xs leading-relaxed max-w-[200px]">
              Premium stays, events & curated products — all in one platform.
            </p>
            <div className="flex gap-3 mt-5">
              {['𝕏', 'in', 'f', '📸'].map((icon, i) => (
                <button key={i}
                  className="w-8 h-8 rounded-full border border-white/10 text-white/40 hover:text-amber-400 hover:border-amber-400/40 text-xs flex items-center justify-center transition-colors">
                  {icon}
                </button>
              ))}
            </div>
          </div>

          {/* Link columns */}
          {Object.entries(LINKS).map(([section, links]) => (
            <div key={section}>
              <p className="text-[11px] font-semibold uppercase tracking-[2px] text-white/30 mb-4">{section}</p>
              <ul className="space-y-2.5">
                {links.map(l => (
                  <li key={l.href}>
                    <Link href={l.href}
                      className="text-white/50 text-sm hover:text-white transition-colors">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="border-t border-white/5 pt-6 flex flex-col md:flex-row justify-between items-center gap-3">
          <p className="text-white/25 text-xs">
            © {new Date().getFullYear()} TaraHarAutsav. All rights reserved.
          </p>
          <div className="flex gap-6">
            {[
              { label: 'Privacy Policy', href: '/privacy' },
              { label: 'Terms of Service', href: '/terms' },
            ].map(l => (
              <Link key={l.href} href={l.href}
                className="text-white/25 text-xs hover:text-white/50 transition-colors">
                {l.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
