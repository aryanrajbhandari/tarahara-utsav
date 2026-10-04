'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

interface MonthPoint { _id: { year: number; month: number }; revenue: number; count: number }

function MiniBarChart({ data, color = 'bg-amber-400' }: { data: number[]; color?: string }) {
  const max = Math.max(...data, 1);
  return (
    <div className="flex items-end gap-1 h-20">
      {data.map((v, i) => (
        <div
          key={i}
          className={`flex-1 ${color} rounded-t opacity-70 hover:opacity-100 transition-opacity`}
          style={{ height: `${(v / max) * 100}%` }}
          title={`Rs. ${v.toLocaleString()}`}
        />
      ))}
    </div>
  );
}

export default function AdminAnalyticsPage() {
  const [rev, setRev] = useState<{
    palace_bookings?: MonthPoint[];
    hotel_bookings?: MonthPoint[];
    shop_orders?: MonthPoint[];
    event_tickets?: MonthPoint[];
  } | null>(null);
  const [top, setTop] = useState<any[]>([]);
  const [signups, setSignups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') ?? '' : '';
    const h = { Authorization: `Bearer ${token}` };
    Promise.all([
      fetch('/api/v1/admin/analytics/revenue/monthly?months=12', { headers: h }).then(r => r.json()).catch(() => ({})),
      fetch('/api/v1/admin/analytics/top-palaces?limit=5', { headers: h }).then(r => r.json()).catch(() => ({ data: [] })),
      fetch('/api/v1/admin/analytics/user-signups?days=30', { headers: h }).then(r => r.json()).catch(() => ({ data: [] })),
    ]).then(([r, t, s]) => {
      setRev(r);
      setTop(t.data ?? []);
      setSignups(s.data ?? []);
    }).finally(() => setLoading(false));
  }, []);

  const palaceBookings = rev?.palace_bookings ?? rev?.hotel_bookings ?? [];
  const palaceBars = Array.from({ length: 12 }, (_, i) => palaceBookings.find((p) => p._id.month === i + 1)?.revenue ?? 0);
  const orderBars  = Array.from({ length: 12 }, (_, i) => rev?.shop_orders?.find((p) => p._id.month === i + 1)?.revenue ?? 0);
  const ticketBars = Array.from({ length: 12 }, (_, i) => rev?.event_tickets?.find((p) => p._id.month === i + 1)?.revenue ?? 0);
  const signupBars = signups.slice(-30).map((s: any) => s.count ?? 0);

  if (loading) return (
    <div className="p-7 space-y-4">
      {[1, 2, 3].map(i => <div key={i} className="animate-pulse bg-white border border-stone-200 rounded-2xl h-40" />)}
    </div>
  );

  return (
    <div className="p-7 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="font-serif text-3xl font-light text-stone-900">Analytics & Insights</h1>
        <p className="text-xs text-stone-400 mt-1">Platform performance across celebration bookings, artisan e-commerce, and festival tickets.</p>
      </div>

      {/* Revenue charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {[
          { label: 'Party Palace Bookings Revenue', bars: palaceBars, color: 'bg-amber-400' },
          { label: 'Shop Orders Revenue',          bars: orderBars,  color: 'bg-emerald-500' },
          { label: 'Festival Ticket Revenue',      bars: ticketBars, color: 'bg-violet-400' },
        ].map(({ label, bars, color }) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white border border-stone-200 rounded-2xl p-5 shadow-xs"
          >
            <p className="font-semibold text-sm mb-1 text-stone-800">{label}</p>
            <p className="text-xs text-stone-400 mb-4">Last 12 months</p>
            <MiniBarChart data={bars} color={color} />
            <div className="flex justify-between text-[10px] text-stone-400 mt-2 font-mono">
              <span>Jan</span><span>Jun</span><span>Dec</span>
            </div>
            <p className="text-lg font-semibold mt-3 text-stone-900">
              Rs. {bars.reduce((a, b) => a + b, 0).toLocaleString()}
              <span className="text-xs font-normal text-stone-400 ml-1">total</span>
            </p>
          </motion.div>
        ))}
      </div>

      {/* User signups */}
      <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-xs">
        <p className="font-semibold text-sm mb-1 text-stone-800">User Registrations</p>
        <p className="text-xs text-stone-400 mb-4">Last 30 days daily trend</p>
        {signupBars.length > 0 ? (
          <>
            <MiniBarChart data={signupBars} color="bg-sky-400" />
            <p className="text-sm text-stone-500 mt-2">
              Total: <span className="font-semibold text-stone-900">{signupBars.reduce((a, b) => a + b, 0)}</span> new users
            </p>
          </>
        ) : (
          <p className="text-stone-400 text-sm py-6 text-center">No signup data recorded yet</p>
        )}
      </div>

      {/* Top party palaces */}
      <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="px-5 py-4 border-b border-stone-100 bg-stone-50/50">
          <p className="font-semibold text-sm text-stone-900">Top Performing Party Palaces</p>
        </div>
        {top.length === 0 ? (
          <p className="text-stone-400 text-sm text-center py-10">No celebration booking data recorded yet</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-stone-50 text-stone-500 text-xs uppercase tracking-wider text-left border-b border-stone-200">
              <tr>
                <th className="px-5 py-3">Party Palace</th>
                <th className="px-4 py-3">Venue Type</th>
                <th className="px-4 py-3">Celebrations</th>
                <th className="px-5 py-3">Total Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {top.map((row: any, i: number) => (
                <tr key={i} className="hover:bg-stone-50/50 transition-colors">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-amber-100 text-amber-700 text-[10px] font-bold flex items-center justify-center shrink-0">
                        {i + 1}
                      </span>
                      <span className="font-semibold text-stone-900">
                        {row.palace_name ?? row.hotel_name ?? `Party Palace ${String(row._id).slice(-6)}`}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-stone-600 text-xs font-medium">
                    {row.venue_type ?? row.hotel_type ?? 'Party Palace'}
                  </td>
                  <td className="px-4 py-3.5 text-stone-700 font-semibold">{row.bookings}</td>
                  <td className="px-5 py-3.5 font-bold text-amber-700">
                    Rs. {Number(row.revenue ?? 0).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
