'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuthStore, useCartStore } from '@/lib/stores';
import CartSidebar from '@/components/shared/CartSidebar';
import { palacesApi, bannersApi } from '@/lib/api';

// Three primary navigation categories as specified
const NAV_LINKS = [
  { label: 'Voting', href: '/voting', description: 'Participate and support contestants in community campaigns' },
  { label: 'Events', href: '/events', description: 'Concerts, cultural gatherings, and local festival passes' },
  { label: 'Party Palace', href: '/hotels', description: 'Find and book celebration venues, halls & party palaces' },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showNotice, setShowNotice] = useState(true);
  const [urgentAlert, setUrgentAlert] = useState<{
    badge: string;
    message: string;
    linkText?: string;
    linkHref?: string;
  } | null>(null);

  const { user, isAuthenticated, logout } = useAuthStore();
  const itemCount = useCartStore((s) => s.itemCount());
  const [isVenuesEnabled, setIsVenuesEnabled] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const effectiveAuth = mounted && isAuthenticated;
  const effectiveUser = mounted ? user : null;
  const effectiveItemCount = mounted ? itemCount : 0;
  const effectiveIsAdmin = mounted && (user?.role === 'admin' || user?.role === 'palace_owner' || user?.role === 'hotel_owner');

  useEffect(() => {
    palacesApi.getStatus()
      .then((res) => {
        setIsVenuesEnabled(res.data.is_party_palace_section_enabled ?? res.data.is_hotel_section_enabled ?? true);
      })
      .catch((err) => {
        console.error('Failed to fetch venue status:', err);
      });
  }, []);

  useEffect(() => {
    bannersApi.getUrgentAlert()
      .then((res) => {
        const alert = res.data?.urgent_alert;
        if (
          alert &&
          alert.is_active &&
          alert.message?.trim() &&
          alert.message.trim() !== "Limited passes remaining for upcoming live events & festival shows. Secure your passes now!"
        ) {
          setUrgentAlert({
            badge: alert.badge || "URGENT ALERT",
            message: alert.message,
            linkText: alert.link_text || undefined,
            linkHref: alert.link_href || undefined,
          });
        } else {
          setUrgentAlert(null);
        }
      })
      .catch((err) => {
        console.error("Failed to fetch urgent alert:", err);
      });
  }, []);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handler, { passive: true });
    return () => window.removeEventListener('scroll', handler);
  }, []);

  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  if (pathname?.startsWith('/admin')) {
    return null;
  }

  const visibleLinks = NAV_LINKS.filter(
    (link) => link.href !== '/hotels' || isVenuesEnabled
  );

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-50 transition-all duration-300">
        {/* Exclusive Urgent Announcement & Emergency Alert Bar (with red emergency blink) */}
        <AnimatePresence>
          {showNotice && urgentAlert && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-[#121316] text-[#E6E1D8] border-b border-red-500/20 text-[11px] py-1.5 px-4 overflow-hidden relative"
            >
              <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 sm:gap-4 min-w-0">
                <div className="flex items-center gap-2 sm:gap-3 truncate min-w-0">
                  {/* Red Emergency Blink Indicator */}
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-red-600 shadow-[0_0_8px_rgba(239,68,68,0.9)]"></span>
                  </span>
                  <span className="tracking-[0.14em] uppercase text-[9px] font-bold text-red-400 bg-red-950/70 border border-red-500/30 px-2 py-0.5 rounded-[2px] shrink-0">
                    {urgentAlert.badge}
                  </span>
                  <span className="truncate text-white font-normal text-[10px] sm:text-[11px]">
                    {urgentAlert.message}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 text-white/70 text-[10px]">
                  {urgentAlert.linkHref && (
                    /^https?:\/\//i.test(urgentAlert.linkHref) ? (
                      <a
                        href={urgentAlert.linkHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#DFBF7A] hover:text-[#C5A059] font-medium transition-colors underline underline-offset-2 hidden sm:inline"
                      >
                        {urgentAlert.linkText || "Explore"} →
                      </a>
                    ) : (
                      <Link
                        href={urgentAlert.linkHref}
                        className="text-[#DFBF7A] hover:text-[#C5A059] font-medium transition-colors underline underline-offset-2 hidden sm:inline"
                      >
                        {urgentAlert.linkText || "Explore"} →
                      </Link>
                    )
                  )}
                  <button
                    onClick={() => setShowNotice(false)}
                    aria-label="Dismiss alert"
                    className="hover:text-white transition-colors text-xs ml-0.5 p-0.5"
                  >
                    ✕
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Commercial Platform Header */}
        <div
          className={`transition-all duration-300 border-b ${
            scrolled
              ? 'bg-[#0E0F12]/95 backdrop-blur-md border-white/10 shadow-lg py-2.5 sm:py-3'
              : 'bg-[#0E0F12] border-white/5 py-3 sm:py-4'
          }`}
        >
          <div className="max-w-7xl mx-auto px-3.5 sm:px-8 flex items-center justify-between gap-2 sm:gap-6">
            {/* Brand Logo - KRAZY NEPAL standing bold on its own */}
            <Link href="/" className="group flex items-center gap-2 sm:gap-3.5 shrink-0 min-w-0">
              <img
                src="/images/logo.png"
                alt="Krazy Nepal Logo"
                className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl object-contain border border-white/10 group-hover:border-[#C5A059]/60 transition-all duration-300 shadow-md shrink-0"
              />
              <span className="font-serif text-lg sm:text-2xl font-normal text-white tracking-[0.08em] sm:tracking-[0.1em] group-hover:text-[#C5A059] transition-colors duration-300 leading-tight whitespace-nowrap">
                KRAZY NEPAL
              </span>
            </Link>

            {/* Desktop Navigation: Voting, Events, Party Palace */}
            <nav className="hidden lg:flex items-center gap-2 xl:gap-4">
              {visibleLinks.map((link) => {
                const isActive = pathname?.startsWith(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`text-[12px] uppercase tracking-[0.14em] font-medium px-3.5 py-2 transition-colors duration-200 relative ${
                      isActive
                        ? 'text-[#C5A059]'
                        : 'text-white/80 hover:text-white'
                    }`}
                  >
                    {link.label}
                    {/* Underline indicator */}
                    <span
                      className={`absolute bottom-0 left-3.5 right-3.5 h-[1.5px] bg-[#C5A059] transition-all duration-300 ${
                        isActive ? 'scale-x-100' : 'scale-x-0 hover:scale-x-100'
                      }`}
                    />
                  </Link>
                );
              })}

              {effectiveIsAdmin && (
                <Link
                  href="/admin"
                  className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#C5A059] px-3 py-1.5 border border-[#C5A059]/40 hover:bg-[#C5A059]/10 transition-colors ml-2 rounded-[2px]"
                >
                  Admin Portal
                </Link>
              )}
            </nav>

            {/* Right Action Suite: Search, Cart, Account */}
            <div className="flex items-center gap-1.5 sm:gap-3 md:gap-4 shrink-0">
              {/* Quick Search */}
              <button
                onClick={() => setSearchOpen(!searchOpen)}
                aria-label="Search Krazy Nepal"
                className="text-white/70 hover:text-[#C5A059] transition-colors p-1.5 flex items-center gap-1.5 text-xs"
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <span className="hidden xl:inline text-[11px] uppercase tracking-wider text-white/50">Search</span>
              </button>

              {/* Shopping Bag / Cart */}
              <button
                onClick={() => setCartOpen(true)}
                aria-label="View Shopping Bag"
                className="relative text-white/80 hover:text-white p-1.5 transition-colors flex items-center gap-1.5"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <path d="M16 10a4 4 0 0 1-8 0" />
                </svg>
                {effectiveItemCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-[#8A1F2D] text-white text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center border border-[#0E0F12]">
                    {effectiveItemCount > 9 ? '9+' : effectiveItemCount}
                  </span>
                )}
              </button>

              {/* User Account / Profile */}
              {effectiveAuth ? (
                <div className="relative group">
                  <button className="flex items-center gap-1.5 sm:gap-2 text-[12px] uppercase tracking-wider text-white/90 hover:text-[#C5A059] p-1 sm:px-3 sm:py-1.5 sm:border border-white/20 hover:border-[#C5A059]/50 transition-all rounded-[2px]">
                    <span className="w-6 h-6 sm:w-5 sm:h-5 rounded-full bg-[#C5A059] text-[#0E0F12] font-serif font-bold text-[11px] flex items-center justify-center shrink-0">
                      {effectiveUser?.first_name?.[0] || 'U'}
                    </span>
                    <span className="hidden sm:inline font-sans text-xs">{effectiveUser?.first_name}</span>
                  </button>
                  <div className="absolute right-0 top-full mt-2 w-48 bg-[#0E0F12] border border-white/10 rounded-[2px] shadow-2xl py-2 opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto transition-all">
                    <div className="px-4 py-2 border-b border-white/10 text-white/40 text-[10px] uppercase tracking-widest">
                      User Account
                    </div>
                    <Link href="/account/bookings" className="block px-4 py-2 text-xs text-white/75 hover:text-white hover:bg-white/5 tracking-wide">
                      Venue Bookings
                    </Link>
                    <Link href="/account/tickets" className="block px-4 py-2 text-xs text-white/75 hover:text-white hover:bg-white/5 tracking-wide">
                      Event Passes
                    </Link>
                    <Link href="/account/orders" className="block px-4 py-2 text-xs text-white/75 hover:text-white hover:bg-white/5 tracking-wide">
                      Product Orders
                    </Link>
                    <Link href="/account/profile" className="block px-4 py-2 text-xs text-white/75 hover:text-white hover:bg-white/5 tracking-wide">
                      Profile &amp; Settings
                    </Link>
                    <div className="border-t border-white/10 my-1" />
                    <button
                      onClick={logout}
                      className="w-full text-left px-4 py-2 text-xs text-[#E57373] hover:bg-white/5 tracking-wide"
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              ) : (
                <div className="hidden sm:flex items-center gap-3">
                  <Link
                    href="/login"
                    className="text-[11px] uppercase tracking-[0.14em] text-white/70 hover:text-white px-2 py-1 transition-colors"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    className="btn-resort-primary py-2 px-3 text-[10px]"
                  >
                    Join
                  </Link>
                </div>
              )}

              {/* Mobile Hamburger */}
              <button
                onClick={() => setMobileOpen(true)}
                aria-label="Open mobile menu"
                className="lg:hidden text-white hover:text-[#C5A059] p-1.5 sm:p-2 transition-colors flex items-center gap-1.5"
              >
                <span className="hidden sm:inline text-[10px] uppercase tracking-widest text-white/70 font-medium">Menu</span>
                <div className="space-y-1 w-4 sm:w-5">
                  <span className="block w-full h-0.5 bg-current rounded-full" />
                  <span className="block w-full h-0.5 bg-current rounded-full" />
                  <span className="block w-2/3 h-0.5 bg-current ml-auto rounded-full" />
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Global Expandable Search Strip */}
        <AnimatePresence>
          {searchOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-[#08090B] border-b border-white/10 px-6 py-4"
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = searchQuery.trim();
                  if (trimmed) {
                    setSearchOpen(false);
                    router.push(`/events?q=${encodeURIComponent(trimmed)}`);
                  }
                }}
                className="max-w-4xl mx-auto flex items-center gap-4"
              >
                <input
                  type="text"
                  placeholder="Search events, party palaces, products…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-transparent text-white border-b border-white/30 focus:border-[#C5A059] py-2 px-1 text-sm md:text-base outline-none font-light placeholder-white/40"
                  autoFocus
                />
                <button
                  type="submit"
                  className="btn-resort-gold py-2 px-5 text-[10px] shrink-0"
                >
                  Search
                </button>
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  className="text-white/40 hover:text-white p-2 text-lg shrink-0"
                  aria-label="Close search"
                >
                  ✕
                </button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Full-Screen Commercial Mobile Navigation */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] bg-[#0E0F12] flex flex-col justify-between p-6 sm:p-10 overflow-y-auto"
          >
            {/* Mobile Header Bar */}
            <div className="flex items-center justify-between border-b border-white/10 pb-5">
              <Link href="/" onClick={() => setMobileOpen(false)} className="flex items-center gap-2.5">
                <img
                  src="/images/logo.png"
                  alt="Krazy Nepal"
                  className="w-8 h-8 rounded-lg object-contain border border-white/10"
                />
                <div className="flex flex-col">
                  <span className="font-serif text-xl text-white tracking-[0.08em] leading-tight">
                    KRAZY NEPAL
                  </span>
                  <span className="text-[8px] tracking-[0.24em] uppercase text-[#C5A059]">
                    Events · Venues · Shopping · Voting
                  </span>
                </div>
              </Link>

              <button
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="w-9 h-9 rounded-full border border-white/20 text-white hover:text-[#C5A059] hover:border-[#C5A059] flex items-center justify-center transition-colors text-base"
              >
                ✕
              </button>
            </div>

            {/* Mobile Nav Links: Voting, Events, Party Palace, Shop */}
            <div className="py-8 space-y-6">
              <p className="text-[10px] uppercase tracking-[0.25em] text-[#C5A059] font-medium">
                Categories
              </p>
              <div className="space-y-4">
                {visibleLinks.map((link) => (
                  <div key={link.href} className="border-b border-white/5 pb-3">
                    <Link
                      href={link.href}
                      onClick={() => setMobileOpen(false)}
                      className="font-serif text-2xl sm:text-3xl text-white hover:text-[#C5A059] transition-colors block"
                    >
                      {link.label}
                    </Link>
                    <p className="text-white/40 text-xs mt-1 font-light">
                      {link.description}
                    </p>
                  </div>
                ))}
                <div className="border-b border-white/5 pb-3">
                  <Link
                    href="/shop"
                    onClick={() => setMobileOpen(false)}
                    className="font-serif text-2xl sm:text-3xl text-white hover:text-[#C5A059] transition-colors block"
                  >
                    Boutique &amp; Shop
                  </Link>
                  <p className="text-white/40 text-xs mt-1 font-light">
                    Local crafts, curated products and festival merchandise
                  </p>
                </div>
                {effectiveIsAdmin && (
                  <div className="border-b border-white/5 pb-3">
                    <Link
                      href="/admin"
                      onClick={() => setMobileOpen(false)}
                      className="font-serif text-2xl text-[#C5A059] block"
                    >
                      Admin Portal
                    </Link>
                  </div>
                )}
              </div>
            </div>

            {/* Mobile Bottom Actions */}
            <div className="space-y-4 pt-6 border-t border-white/10">
              {!effectiveAuth ? (
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="text-center py-2.5 border border-white/20 text-white text-xs uppercase tracking-wider rounded-[2px]"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileOpen(false)}
                    className="text-center py-2.5 bg-[#C5A059] text-[#0E0F12] text-xs font-semibold uppercase tracking-wider rounded-[2px]"
                  >
                    Get Started
                  </Link>
                </div>
              ) : (
                <div className="flex items-center justify-between text-xs text-white/60 pt-2">
                  <span>Signed in as {effectiveUser?.email}</span>
                  <button
                    onClick={() => {
                      logout();
                      setMobileOpen(false);
                    }}
                    className="text-[#E57373] underline"
                  >
                    Sign out
                  </button>
                </div>
              )}

              <p className="text-white/30 text-[10px] text-center tracking-widest uppercase pt-2">
                Krazy Nepal · Marketplace &amp; Community Experience Platform
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cart Drawer */}
      <CartSidebar open={cartOpen} onClose={() => setCartOpen(false)} />
    </>
  );
}
