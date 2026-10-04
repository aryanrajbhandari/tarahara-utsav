'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { useAuthStore } from '@/lib/stores';
import { usersApi } from '@/lib/api';

export default function AccountDashboardPage() {
  const { user, logout } = useAuthStore();
  const router = useRouter();
  const [stats, setStats] = useState({ total_bookings: 0, total_orders: 0, total_tickets: 0 });
  const [loadingStats, setLoadingStats] = useState(true);

  useEffect(() => {
    usersApi
      .activitySummary()
      .then((r) => setStats(r.data))
      .catch((err) => console.error('Failed to load activity stats', err))
      .finally(() => setLoadingStats(false));
  }, []);

  const handleLogout = () => {
    logout();
    router.push('/');
  };

  const navCards = [
    {
      title: 'Party Palace Bookings',
      desc: 'View confirmed venue dates, hall specifications, and payment receipts',
      count: stats.total_bookings,
      href: '/account/bookings',
      icon: '🏛️',
    },
    {
      title: 'Event Passes & Tickets',
      desc: 'Access your official digital admission QR passes and festival schedules',
      count: stats.total_tickets,
      href: '/account/tickets',
      icon: '🎟️',
    },
    {
      title: 'Marketplace Orders',
      desc: 'Track dispatched local products, delivery status, and order invoices',
      count: stats.total_orders,
      href: '/account/orders',
      icon: '🛍️',
    },
    {
      title: 'Profile & Account Settings',
      desc: 'Update your contact details, security password, and account information',
      count: null,
      href: '/account/profile',
      icon: '👤',
    },
  ];

  return (
    <div className="pt-28 pb-20 min-h-screen bg-[#FAF8F5]">
      <div className="max-w-5xl mx-auto px-6 sm:px-8">
        {/* Welcome Member Banner */}
        <div className="bg-white border border-[#E6E1D8] p-8 sm:p-10 mb-10 rounded-[2px] shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-6 border-b border-[#F0ECE4]">
            <div className="flex items-center gap-5">
              <div className="w-16 h-16 rounded-[2px] bg-[#0E0F12] border border-[#C5A059]/40 flex items-center justify-center font-serif text-2xl text-[#C5A059] font-light">
                {user?.first_name?.charAt(0) || 'U'}
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-[0.24em] font-medium text-[#A07840] block mb-0.5">
                  Krazy Nepal Member Desk
                </span>
                <div className="flex items-center gap-2">
                  <h1 className="font-serif text-2xl sm:text-3xl font-light text-[#181716]">
                    Welcome, {user?.first_name || 'Member'}
                  </h1>
                  {user?.role && user.role !== 'customer' && (
                    <span className="text-[9px] uppercase tracking-wider font-semibold bg-[#8A1F2D] text-white px-2 py-0.5 rounded-[1px]">
                      {user.role}
                    </span>
                  )}
                </div>
                <p className="text-stone-400 text-xs font-light mt-1 font-mono">{user?.email}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {(user?.role === 'admin' || user?.role === 'palace_owner' || user?.role === 'hotel_owner') && (
                <Link
                  href="/admin"
                  className="btn-resort-dark py-2.5 px-4 text-[10px]"
                >
                  Management Portal →
                </Link>
              )}
              <button
                onClick={handleLogout}
                className="btn-resort-outline py-2.5 px-4 text-[10px]"
              >
                Sign Out
              </button>
            </div>
          </div>

          <div className="pt-6 flex flex-wrap gap-8 text-xs text-stone-500 font-light">
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-stone-400 font-medium">Venue Bookings</span>
              <span className="font-serif text-lg text-[#181716] font-medium">{loadingStats ? '…' : stats.total_bookings}</span>
            </div>
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-stone-400 font-medium">Event Passes</span>
              <span className="font-serif text-lg text-[#181716] font-medium">{loadingStats ? '…' : stats.total_tickets}</span>
            </div>
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-stone-400 font-medium">Marketplace Orders</span>
              <span className="font-serif text-lg text-[#181716] font-medium">{loadingStats ? '…' : stats.total_orders}</span>
            </div>
          </div>
        </div>

        {/* Member Navigation Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 mb-8">
          {navCards.map((card, i) => (
            <motion.div
              key={card.title}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <Link href={card.href} className="block group h-full">
                <div className="bg-white border border-[#E6E1D8] hover:border-[#C5A059] p-6 sm:p-8 rounded-[2px] transition-all duration-300 h-full flex flex-col justify-between shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-editorial">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-2xl">{card.icon}</span>
                      {card.count !== null && (
                        <span className="font-serif text-2xl font-light text-[#8A1F2D]">
                          {loadingStats ? '…' : card.count}
                        </span>
                      )}
                    </div>
                    <h2 className="font-serif text-xl sm:text-2xl font-light text-[#181716] group-hover:text-[#8A1F2D] transition-colors mb-2">
                      {card.title}
                    </h2>
                    <p className="text-stone-500 text-xs sm:text-sm font-light leading-relaxed mb-6">
                      {card.desc}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#F0ECE4] flex items-center justify-between text-xs text-[#A07840] font-semibold uppercase tracking-wider group-hover:text-[#8A1F2D] transition-colors">
                    <span>Manage Activity</span>
                    <span>→</span>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
