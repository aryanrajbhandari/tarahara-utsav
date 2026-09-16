'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuthStore, useCartStore } from '@/lib/stores';
import CartSidebar from '@/components/shared/CartSidebar';
import { hotelsApi } from '@/lib/api';

const NAV_LINKS = [
  { label: 'Hotels',  href: '/hotels'  },
  { label: 'Events',  href: '/events'  },
  { label: 'Shop',    href: '/shop'    },
];

export default function Navbar() {
  const pathname       = usePathname();
  const [scrolled,     setScrolled]     = useState(false);
  const [mobileOpen,   setMobileOpen]   = useState(false);
  const [cartOpen,     setCartOpen]     = useState(false);
  const { user, isAuthenticated, logout } = useAuthStore();
  const itemCount = useCartStore((s) => s.itemCount());
  const [isHotelsEnabled, setIsHotelsEnabled] = useState(true);

  useEffect(() => {
    hotelsApi.getStatus()
      .then((res) => {
        setIsHotelsEnabled(res.data.is_hotel_section_enabled);
      })
      .catch((err) => {
        console.error('Failed to fetch hotels status:', err);
      });
  }, []);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', handler, { passive: true });
    return () => window.removeEventListener('scroll', handler);
  }, []);

  if (pathname?.startsWith('/admin')) {
    return null;
  }

  const isAdmin = user?.role === 'admin' || user?.role === 'hotel_owner';

  const visibleLinks = NAV_LINKS.filter(
    (link) => link.href !== '/hotels' || isHotelsEnabled
  );

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled ? 'bg-stone-900/95 backdrop-blur-md shadow-lg' : 'bg-stone-900'
      } border-b border-amber-400/10`}
    >
      <div className="max-w-7xl mx-auto px-5 h-[60px] flex items-center justify-between gap-6">

        {/* Logo */}
        <Link href="/" className="font-serif text-xl font-semibold text-amber-400 tracking-wide shrink-0">
          TaraHarAutsav
        </Link>

        {/* Desktop nav links */}
        <nav className="hidden md:flex items-center gap-1">
          {visibleLinks.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`text-[13px] font-medium px-3.5 py-2 rounded-lg transition-colors ${
                pathname?.startsWith(l.href)
                  ? 'text-amber-400 bg-amber-400/8'
                  : 'text-white/60 hover:text-white hover:bg-white/5'
              }`}
            >
              {l.label}
            </Link>
          ))}
          {isAdmin && (
            <Link
              href="/admin"
              className={`text-[13px] font-medium px-3.5 py-2 rounded-lg transition-colors ${
                pathname?.startsWith('/admin')
                  ? 'text-amber-400'
                  : 'text-amber-400/50 hover:text-amber-400'
              }`}
            >
              Admin
            </Link>
          )}
        </nav>

        {/* Right side */}
        <div className="flex items-center gap-2">
          {/* Cart */}
          <button
            onClick={() => setCartOpen(true)}
            className="relative flex items-center gap-1.5 text-white/60 hover:text-amber-400 text-[13px] px-2.5 py-1.5 rounded-lg border border-white/10 hover:border-amber-400/30 transition-all"
          >
            🛍
            {itemCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-amber-400 text-stone-900 text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                {itemCount > 9 ? '9+' : itemCount}
              </span>
            )}
          </button>

          {/* Auth */}
          {isAuthenticated ? (
            <div className="relative group hidden md:block">
              <button className="flex items-center gap-2 text-[13px] text-white/70 hover:text-white px-3 py-1.5 rounded-lg border border-white/10 hover:border-white/20 transition-all">
                <span className="w-6 h-6 bg-amber-400 text-stone-900 font-bold text-xs rounded-full flex items-center justify-center">
                  {user?.first_name?.[0]}
                </span>
                {user?.first_name}
              </button>
              <div className="absolute right-0 top-full mt-1 w-44 bg-stone-800 border border-white/10 rounded-xl overflow-hidden shadow-2xl opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto transition-all">
                <Link href="/account/bookings" className="block px-4 py-2.5 text-[13px] text-white/70 hover:text-white hover:bg-white/5">My Bookings</Link>
                <Link href="/account/tickets"  className="block px-4 py-2.5 text-[13px] text-white/70 hover:text-white hover:bg-white/5">My Tickets</Link>
                <Link href="/account/orders"   className="block px-4 py-2.5 text-[13px] text-white/70 hover:text-white hover:bg-white/5">My Orders</Link>
                <hr className="border-white/10" />
                <button onClick={logout} className="w-full text-left px-4 py-2.5 text-[13px] text-red-400 hover:bg-white/5">
                  Sign out
                </button>
              </div>
            </div>
          ) : (
            <div className="hidden md:flex gap-2">
              <Link href="/login"    className="text-[13px] text-white/60 hover:text-white px-3 py-1.5 rounded-lg transition-colors">
                Sign in
              </Link>
              <Link href="/register" className="text-[13px] font-semibold bg-amber-400 text-stone-900 px-4 py-1.5 rounded-lg hover:bg-amber-300 transition-colors">
                Get started
              </Link>
            </div>
          )}

          {/* Mobile hamburger */}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="md:hidden text-white/60 hover:text-white p-1.5"
          >
            <span className="sr-only">Open menu</span>
            <div className="space-y-1.5">
              <span className="block w-5 h-0.5 bg-current" />
              <span className="block w-5 h-0.5 bg-current" />
              <span className="block w-5 h-0.5 bg-current" />
            </div>
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="md:hidden overflow-hidden bg-stone-900 border-t border-white/5 px-5 pb-5"
          >
            {visibleLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setMobileOpen(false)}
                className="block py-3 text-sm text-white/60 hover:text-white border-b border-white/5"
              >
                {l.label}
              </Link>
            ))}
            {!isAuthenticated ? (
              <div className="pt-4 flex flex-col gap-2">
                <Link href="/login"    onClick={() => setMobileOpen(false)} className="text-sm text-center text-white py-2.5 border border-white/15 rounded-xl">Sign in</Link>
                <Link href="/register" onClick={() => setMobileOpen(false)} className="text-sm text-center font-semibold bg-amber-400 text-stone-900 py-2.5 rounded-xl">Get started</Link>
              </div>
            ) : (
              <button onClick={() => { logout(); setMobileOpen(false); }} className="mt-4 w-full text-sm text-red-400 py-2.5 border border-white/10 rounded-xl">
                Sign out
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      {/* Cart Drawer */}
      <CartSidebar open={cartOpen} onClose={() => setCartOpen(false)} />
    </header>
  );
}
