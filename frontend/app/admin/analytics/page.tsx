'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

interface MonthPoint { _id: { year: number; month: number }; revenue: number; count: number }

const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function MiniBarChart({ data, color = 'bg-amber-400' }: { data: number[]; color?: string }) {
  const max = Math.max(...data, 1);
  return (
    <div className="flex items-end gap-1 h-20">
      {data.map((v, i) => (
        <div key={i} className={`flex-1 ${color} rounded-t opacity-70 hover:opacity-100 transition-opacity`}
          style={{ height: `${(v / max) * 100}%` }} title={`रू ${v.toLocaleString('ne-NP')}`} />
      ))}
    </div>
  );
}

export default function AdminAnalyticsPage() {
  const [rev,     setRev]     = useState<{ hotel_bookings: MonthPoint[]; shop_orders: MonthPoint[]; event_tickets: MonthPoint[] } | null>(null);
  const [top,     setTop]     = useState<any[]>([]);
  const [signups, setSignups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('access_token') ?? '';
    const h = { Authorization: `Bearer ${token}` };
    Promise.all([
      fetch('/api/v1/admin/analytics/revenue/monthly?months=12', { headers: h }).then(r => r.json()),
      fetch('/api/v1/admin/analytics/top-properties?limit=5',    { headers: h }).then(r => r.json()),
      fetch('/api/v1/admin/analytics/user-signups?days=30',      { headers: h }).then(r => r.json()),
    ]).then(([r, t, s]) => {
      setRev(r);
      setTop(t.data ?? []);
      setSignups(s.data ?? []);
    }).finally(() => setLoading(false));
  }, []);

  const hotelBars  = Array.from({ length: 12 }, (_, i) => rev?.hotel_bookings?.find(p => p._id.month === i + 1)?.revenue ?? 0);
  const orderBars  = Array.from({ length: 12 }, (_, i) => rev?.shop_orders?.find(p => p._id.month === i + 1)?.revenue ?? 0);
  const ticketBars = Array.from({ length: 12 }, (_, i) => rev?.event_tickets?.find(p => p._id.month === i + 1)?.revenue ?? 0);
  const signupBars = signups.slice(-30).map((s: any) => s.count ?? 0);

  if (loading) return (
    <div className="p-7 space-y-4">
      {[1,2,3].map(i => <div key={i} className="animate-pulse bg-white border border-stone-200 rounded-2xl h-40" />)}
    </div>
  );

  return (
    <div className="p-7 space-y-6">
      <h1 className="font-serif text-3xl font-light">Analytics</h1>

      {/* Revenue charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {[
          { label: 'Hotel Bookings Revenue', bars: hotelBars,  color: 'bg-amber-400'   },
          { label: 'Shop Orders Revenue',    bars: orderBars,  color: 'bg-emerald-500' },
          { label: 'Ticket Sales Revenue',   bars: ticketBars, color: 'bg-violet-400'  },
        ].map(({ label, bars, color }) => (
          <motion.div key={label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
            className="bg-white border border-stone-200 rounded-2xl p-5">
            <p className="font-semibold text-sm mb-1">{label}</p>
            <p className="text-xs text-stone-400 mb-4">Last 12 months</p>
            <MiniBarChart data={bars} color={color} />
            <div className="flex justify-between text-[10px] text-stone-400 mt-2">
              <span>Jan</span><span>Jun</span><span>Dec</span>
            </div>
            <p className="text-lg font-semibold mt-3">
              रू {bars.reduce((a, b) => a + b, 0).toLocaleString('ne-NP')}
              <span className="text-xs font-normal text-stone-400 ml-1">total</span>
            </p>
          </motion.div>
        ))}
      </div>

      {/* User signups */}
      <div className="bg-white border border-stone-200 rounded-2xl p-5">
        <p className="font-semibold text-sm mb-1">User signups</p>
        <p className="text-xs text-stone-400 mb-4">Last 30 days</p>
        {signupBars.length > 0 ? (
          <>
            <MiniBarChart data={signupBars} color="bg-sky-400" />
            <p className="text-sm text-stone-500 mt-2">
              Total: <span className="font-semibold text-stone-900">{signupBars.reduce((a, b) => a + b, 0)}</span> new users
            </p>
          </>
        ) : (
          <p className="text-stone-400 text-sm py-6 text-center">No signup data yet</p>
        )}
      </div>

      {/* Top properties */}
      <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-100">
          <p className="font-semibold text-sm">Top performing hotels</p>
        </div>
        {top.length === 0 ? (
          <p className="text-stone-400 text-sm text-center py-10">No booking data yet</p>
        ) : (
          <table className="w-full text-sm admin-table">
            <thead>
              <tr><th>Hotel</th><th>Bookings</th><th>Revenue</th><th>Avg stay</th></tr>
            </thead>
            <tbody>
              {top.map((row: any, i: number) => (
                <tr key={i}>
                  <td>
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-amber-100 text-amber-700 text-[10px] font-bold flex items-center justify-center">{i + 1}</span>
                      <span className="font-medium">{row.hotel_name ?? `Hotel ${String(row._id).slice(-6)}`}</span>
                    </div>
                  </td>
                  <td>{row.bookings}</td>
                  <td className="font-semibold">रू {Number(row.revenue ?? 0).toLocaleString('ne-NP')}</td>
                  <td className="text-stone-400">{row.avg_stay} nights</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
