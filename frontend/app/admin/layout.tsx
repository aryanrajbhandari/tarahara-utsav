'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/stores';

const MENU = [
  {
    group: 'Overview',
    items: [
      { label: 'Dashboard',  href: '/admin',            icon: '⊞' },
      { label: 'Analytics',  href: '/admin/analytics',  icon: '📊' },
    ],
  },
  {
    group: 'Manage',
    items: [
      { label: 'Bookings',      href: '/admin/bookings',      icon: '📅' },
      { label: 'Party Palaces', href: '/admin/party-palaces', icon: '🏛️' },
      { label: 'Banquet Halls', href: '/admin/banquet-halls', icon: '🎪' },
      { label: 'Events & Ticket Stock', href: '/admin/events',        icon: '🎟' },
      { label: 'Gate Staff IDs', href: '/admin/staff',        icon: '📱' },
      { label: 'Live Gate Scanner', href: '/scan',            icon: '📷' },
      { label: 'Partner Quotas & Sales', href: '/admin/platforms', icon: '📊' },
      { label: 'Voting',        href: '/admin/voting',        icon: '🏆' },
      { label: 'Products',      href: '/admin/products',      icon: '📦' },
      { label: 'Orders',        href: '/admin/orders',        icon: '🛍' },
      { label: 'Ads & Sponsors', href: '/admin/ads',          icon: '📢' },
      { label: 'Pop-up Modal',   href: '/admin/popup',        icon: '🪟' },
      { label: 'Hero Banners',   href: '/admin/banners',      icon: '🌄' },
      { label: 'Partner Inquiries', href: '/admin/inquiries', icon: '📩' },
    ],
  },
  {
    group: 'Users',
    items: [
      { label: 'Users',      href: '/admin/users',      icon: '👥' },
      { label: 'Reviews',    href: '/admin/reviews',    icon: '⭐' },
    ],
  },
  {
    group: 'System',
    items: [
      { label: 'Payments',   href: '/admin/payments',   icon: '💳' },
      { label: 'Audit Logs', href: '/admin/audit-logs', icon: '📋' },
      { label: 'CMS',        href: '/admin/cms',        icon: '🖼' },
      { label: 'Settings',   href: '/admin/settings',   icon: '⚙️' },
    ],
  },
];

const isPathAllowed = (path: string, role?: string) => {
  if (role === 'admin') return true;
  if (role === 'palace_owner' || role === 'hotel_owner') {
    return (
      [
        '/admin/bookings',
        '/admin/party-palaces',
        '/admin/banquet-halls',
        '/admin/hotels',
        '/admin/rooms',
      ].some((p) => path === p || path.startsWith(p + '/')) || path === '/admin'
    );
  }
  return false;
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated } = useAuthStore();
  const [mounted, setMounted] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const router   = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    if (!isAuthenticated || (user?.role !== 'admin' && user?.role !== 'palace_owner' && user?.role !== 'hotel_owner')) {
      router.replace('/login?redirect=/admin');
      return;
    }
    if (pathname && !isPathAllowed(pathname, user?.role)) {
      router.replace('/admin');
    }
  }, [isAuthenticated, user, router, pathname, mounted]);

  if (!mounted || (!isAuthenticated && typeof window !== 'undefined')) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-50">
        <div className="w-8 h-8 border-4 border-amber-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated || (user?.role !== 'admin' && user?.role !== 'palace_owner' && user?.role !== 'hotel_owner')) return null;

  // Filter menu based on allowed paths for the current user's role
  const filteredMenu = MENU.map((section) => {
    const items = section.items.filter((item) => isPathAllowed(item.href, user?.role));
    return { ...section, items };
  }).filter((section) => section.items.length > 0);

  return (
    <div className="flex min-h-screen">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-30 md:hidden" 
          onClick={() => setSidebarOpen(false)} 
        />
      )}

      {/* Sidebar */}
      <aside className={`w-56 bg-stone-900 border-r border-amber-400/10 fixed left-0 top-0 bottom-0 overflow-y-auto z-40 shrink-0 transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0`}>
        <div className="py-5">
          <div className="px-4 pb-4 mb-2 border-b border-white/5 flex justify-between items-center">
            <Link href="/admin" className="flex items-center gap-2">
              <img
                src="/images/logo.png"
                alt="Krazy Nepal"
                className="w-6 h-6 rounded-md object-contain border border-amber-400/20"
              />
              <span className="font-serif text-sm text-amber-400 tracking-wide">KrazyNepal</span>
            </Link>
            <span className="text-[9px] uppercase tracking-wider text-amber-400/60 font-sans border border-amber-400/20 px-1.5 py-0.5 rounded bg-amber-400/5">
              {user?.role === 'admin' ? 'Admin' : 'Venue Owner'}
            </span>
          </div>

          {filteredMenu.map((section) => (
            <div key={section.group} className="mt-5 px-3">
              <p className="text-[10px] font-semibold uppercase tracking-[1.5px] text-white/25 px-2 mb-2">
                {section.group}
              </p>
              {section.items.map((item) => {
                const active = pathname === item.href || (item.href !== '/admin' && pathname?.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] mb-0.5 transition-colors ${
                      active
                        ? 'bg-amber-400/10 text-amber-400'
                        : 'text-white/50 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <span className="text-base leading-none">{item.icon}</span>
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}

          {/* Back to site */}
          <div className="mt-6 px-3 border-t border-white/5 pt-4">
            <Link
              href="/"
              onClick={() => setSidebarOpen(false)}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] text-white/40 hover:text-white hover:bg-white/5 transition-colors"
            >
              <span>←</span> Back to site
            </Link>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 md:ml-56 bg-stone-50 min-h-screen overflow-auto flex flex-col">
        {/* Mobile Header */}
        <div className="md:hidden flex items-center justify-between p-4 bg-white border-b border-stone-200 shrink-0">
          <p className="font-serif text-lg font-medium text-stone-900">Dashboard</p>
          <button 
            onClick={() => setSidebarOpen(true)}
            className="p-2 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition-colors"
          >
            <span className="sr-only">Open sidebar</span>
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </div>
        
        <div className="flex-1 overflow-auto">
          {children}
        </div>
      </div>
    </div>
  );
}

