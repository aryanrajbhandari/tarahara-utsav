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
      title: 'Hotel Bookings',
      desc: 'View confirmed reservations and upcoming stays',
      count: stats.total_bookings,
      href: '/account/bookings',
      icon: '🏨',
      color: 'border-amber-200 bg-amber-50/50 hover:border-amber-400',
    },
    {
      title: 'Event Tickets',
      desc: 'Access QR check-in passes and event details',
      count: stats.total_tickets,
      href: '/account/tickets',
      icon: '🎟',
      color: 'border-blue-200 bg-blue-50/50 hover:border-blue-400',
    },
    {
      title: 'Shop Orders',
      desc: 'Track shipping status and merchandise history',
      count: stats.total_orders,
      href: '/account/orders',
      icon: '🛍',
      color: 'border-emerald-200 bg-emerald-50/50 hover:border-emerald-400',
    },
    {
      title: 'Profile & Security',
      desc: 'Manage your contact info and change password',
      count: null,
      href: '/account/profile',
      icon: '👤',
      color: 'border-stone-200 bg-stone-50/50 hover:border-stone-400',
    },
  ];

  return (
    <div className="pt-24 pb-16 min-h-screen bg-stone-50">
      <div className="max-w-5xl mx-auto px-6">
        {/* Welcome Header */}
        <div className="bg-white rounded-3xl border border-stone-200 p-8 mb-8 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-amber-100 border border-amber-300 flex items-center justify-center text-2xl font-serif text-amber-900 font-semibold">
                {user?.first_name?.charAt(0) || 'U'}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-serif text-2xl sm:text-3xl font-light text-stone-900">
                    Welcome back, {user?.first_name || 'Guest'}
                  </h1>
                  {user?.role && user.role !== 'customer' && (
                    <span className="text-[10px] font-semibold uppercase tracking-wider bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full border border-amber-200">
                      {user.role}
                    </span>
                  )}
                </div>
                <p className="text-stone-400 text-xs sm:text-sm mt-1">{user?.email}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {user?.role === 'admin' && (
                <Link
                  href="/admin"
                  className="bg-amber-400 hover:bg-amber-500 text-stone-900 font-semibold px-4 py-2 rounded-xl text-xs transition-colors"
                >
                  Admin Portal →
                </Link>
              )}
              {user?.role === 'hotel_owner' && (
                <Link
                  href="/admin"
                  className="bg-amber-400 hover:bg-amber-500 text-stone-900 font-semibold px-4 py-2 rounded-xl text-xs transition-colors"
                >
                  Owner Portal →
                </Link>
              )}
              <button
                onClick={handleLogout}
                className="border border-stone-200 hover:bg-stone-100 text-stone-700 font-medium px-4 py-2 rounded-xl text-xs transition-colors"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          {navCards.map((card, i) => (
            <motion.div
              key={card.title}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <Link href={card.href} className="block group h-full">
                <div
                  className={`rounded-3xl border p-6 bg-white transition-all shadow-sm group-hover:shadow-md h-full flex flex-col justify-between ${card.color}`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-3xl">{card.icon}</span>
                      {card.count !== null && (
                        <span className="font-serif text-xl font-medium text-stone-800">
                          {loadingStats ? '…' : card.count}
                        </span>
                      )}
                    </div>
                    <h2 className="font-serif text-xl font-light text-stone-900 mb-1">{card.title}</h2>
                    <p className="text-stone-500 text-xs leading-relaxed">{card.desc}</p>
                  </div>

                  <div className="pt-6 flex items-center text-xs font-semibold text-stone-900 group-hover:text-amber-600 transition-colors">
                    <span>Manage {card.title.toLowerCase()}</span>
                    <span className="ml-1 transition-transform group-hover:translate-x-1">→</span>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>

        {/* Quick Explore Strip */}
        <div className="bg-stone-900 rounded-3xl p-6 sm:p-8 text-white flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[3px] text-amber-400 mb-1">
              Explore More
            </p>
            <h3 className="font-serif text-xl font-light">Looking for your next experience?</h3>
            <p className="text-white/50 text-xs mt-1">Discover curated stays, concerts, and cultural events.</p>
          </div>
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <Link
              href="/hotels"
              className="flex-1 sm:flex-none text-center bg-white/10 hover:bg-white/20 text-white font-medium text-xs px-4 py-2.5 rounded-xl transition"
            >
              Hotels
            </Link>
            <Link
              href="/events"
              className="flex-1 sm:flex-none text-center bg-white/10 hover:bg-white/20 text-white font-medium text-xs px-4 py-2.5 rounded-xl transition"
            >
              Events
            </Link>
            <Link
              href="/voting"
              className="flex-1 sm:flex-none text-center bg-amber-400 hover:bg-amber-500 text-stone-900 font-semibold text-xs px-4 py-2.5 rounded-xl transition"
            >
              Voting 🏆
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
