'use client';

import { useEffect, useState } from 'react';
import { adminApi, roomsApi } from '@/lib/api';
import { toast } from 'sonner';

import { useAuthStore } from '@/lib/stores';

interface DashboardData {
  total_users?: number;
  total_hotels?: number;
  total_events?: number;
  total_products?: number;
  bookings_this_month: number;
  tickets_this_month?: number;
  orders_this_month?: number;
  hotel_revenue: number;
  order_revenue?: number;
  total_revenue: number;
  revenue_change_pct: number;
  booking_change_pct: number;
}

interface RecentBooking {
  id?: string;
  _id?: string;
  user_id: string;
  hotel_id: string;
  check_in: string;
  check_out: string;
  total_price: number;
  status: 'pending' | 'confirmed' | 'cancelled' | 'completed';
  guest_name?: string;
  guest_email?: string;
  hotel_name?: string;
}

function MetricCard({ label, value, change, positive = true }: {
  label: string; value: string; change?: string; positive?: boolean;
}) {
  return (
    <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm">
      <p className="text-[10px] font-bold text-stone-400 uppercase tracking-wider mb-2">{label}</p>
      <p className="font-serif text-3xl font-light text-stone-900 mb-1">{value}</p>
      {change && (
        <p className={`text-xs font-medium flex items-center gap-1 ${positive ? 'text-emerald-600' : 'text-red-500'}`}>
          <span>{positive ? '↑' : '↓'}</span>{change}
        </p>
      )}
    </div>
  );
}

const STATUS_STYLES: Record<string, string> = {
  confirmed: 'bg-green-50 text-green-700 border border-green-200',
  pending:   'bg-amber-50 text-amber-700 border border-amber-200',
  cancelled: 'bg-red-50   text-red-600 border border-red-200',
  completed: 'bg-blue-50  text-blue-700 border border-blue-200',
};

export default function AdminDashboard() {
  const { user } = useAuthStore();
  const isHotelOwner = user?.role === 'hotel_owner';

  const [data, setData] = useState<DashboardData | null>(null);
  const [recentBookings, setRecentBookings] = useState<RecentBooking[]>([]);
  const [hotels, setHotels] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      fetchDashboardData();
    }
  }, [user]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      if (isHotelOwner) {
        // Hotel Owner scoped calls
        const [dashRes, bookingsRes, hotelsRes] = await Promise.all([
          adminApi.dashboard(),
          adminApi.listBookings({ limit: 5 }),
          adminApi.listHotels({ limit: 100 }),
        ]);
        setData(dashRes.data);
        setRecentBookings(bookingsRes.data.data ?? []);
        setHotels(hotelsRes.data.data ?? []);
        setUsers([]);
      } else {
        // Super Admin calls
        const [dashRes, bookingsRes, hotelsRes, usersRes] = await Promise.all([
          adminApi.dashboard(),
          adminApi.listBookings({ limit: 5 }),
          adminApi.listHotels({ limit: 100 }),
          adminApi.listUsers({ limit: 200 })
        ]);
        setData(dashRes.data);
        setRecentBookings(bookingsRes.data.data ?? []);
        setHotels(hotelsRes.data.data ?? []);
        setUsers(usersRes.data.data ?? []);
      }
    } catch (err) {
      toast.error('Failed to load dashboard metrics.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getUserName = (row: RecentBooking) => {
    if (row.guest_name) return row.guest_name;
    const u = users.find(x => (x.id === row.user_id || x._id === row.user_id));
    return u ? `${u.first_name} ${u.last_name}` : `ID: ...${row.user_id.slice(-6).toUpperCase()}`;
  };

  const getHotelName = (row: RecentBooking) => {
    if (row.hotel_name) return row.hotel_name;
    const h = hotels.find(x => (x.id === row.hotel_id || x._id === row.hotel_id));
    return h ? h.name : 'Unknown Hotel';
  };

  const fmt = (n: number) =>
    n >= 1000 ? `Rs. ${(n / 1000).toFixed(1)}k` : `Rs. ${n.toFixed(0)}`;

  // Calculate Breakdown percentages (Super Admin only)
  const hotelRevenue = data?.hotel_revenue ?? 0;
  const shopRevenue = data?.order_revenue ?? 0;
  const totalRev = hotelRevenue + shopRevenue || 1;
  const hotelPct = Math.round((hotelRevenue / totalRev) * 100);
  const shopPct = Math.round((shopRevenue / totalRev) * 100);

  return (
    <div className="p-7 max-w-7xl mx-auto space-y-6">
      {/* Topbar */}
      <div className="flex justify-between items-center mb-4">
        <div>
          <h1 className="font-serif text-3xl font-light">
            Good morning, {user?.first_name || 'Admin'}
          </h1>
          <p className="text-xs text-stone-400 mt-1">Here's a live summary of your booking and commerce activity.</p>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-white border border-stone-200 rounded-2xl p-5 animate-pulse h-[110px]" />
          ))
        ) : (
          <>
            <MetricCard
              label="Total Revenue"
              value={data ? `Rs. ${data.total_revenue.toLocaleString()}` : '—'}
              change={`${data ? Math.abs(data.revenue_change_pct) : 0}% vs last month`}
              positive={data ? data.revenue_change_pct >= 0 : true}
            />
            <MetricCard
              label="Hotel Bookings"
              value={data ? String(data.bookings_this_month) : '—'}
              change={`${data ? Math.abs(data.booking_change_pct) : 0}% vs last month`}
              positive={data ? data.booking_change_pct >= 0 : true}
            />
            {isHotelOwner ? (
              <MetricCard
                label="Owned Properties"
                value={data ? String(data.total_hotels) : '—'}
                change="Active hotel listings"
              />
            ) : (
              <>
                <MetricCard
                  label="Tickets Sold"
                  value={data ? String(data.tickets_this_month) : '—'}
                  change="Active event sessions"
                />
                <MetricCard
                  label="Shop Orders"
                  value={data ? String(data.orders_this_month) : '—'}
                  change="Items awaiting shipment"
                />
              </>
            )}
          </>
        )}
      </div>

      {/* Two-col charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Revenue chart */}
        <div className={`bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-sm ${isHotelOwner ? 'lg:col-span-2' : ''}`}>
          <div className="px-5 py-4 border-b border-stone-100 bg-stone-50/50 flex justify-between items-center">
            <span className="font-semibold text-sm font-sans">Revenue Trends (Recent Activity)</span>
          </div>
          <div className="px-5 py-6">
            <div className="flex items-end gap-2.5 h-28">
              {[40, 55, 65, 50, 75, 90, 80, 85, 95, 78, 88, 100].map((h, i) => (
                <div
                  key={i}
                  className="flex-1 bg-amber-400 rounded-t opacity-70 hover:opacity-100 transition-all cursor-pointer h-full"
                  style={{ height: `${h}%` }}
                  title={`${h}%`}
                />
              ))}
            </div>
            <div className="flex justify-between text-[10px] text-stone-400 mt-2 font-mono uppercase">
              <span>Past Quarters</span><span>Current Month</span>
            </div>
          </div>
        </div>

        {/* Breakdown */}
        {!isHotelOwner && (
          <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="px-5 py-4 border-b border-stone-100 bg-stone-50/50">
              <span className="font-semibold text-sm">Revenue Split Breakdown</span>
            </div>
            <div className="px-5 py-6 space-y-5">
              {[
                { label: 'Lodging (Hotels & Rooms)', pct: hotelPct, amount: hotelRevenue, color: 'bg-amber-400' },
                { label: 'E-Commerce (Local Goods)', pct: shopPct, amount: shopRevenue, color: 'bg-stone-800' },
              ].map((row) => (
                <div key={row.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-semibold text-stone-700">
                    <div className="flex items-center gap-2">
                      <div className={`w-2.5 h-2.5 rounded-full ${row.color}`} />
                      <span>{row.label}</span>
                    </div>
                    <span>रू {row.amount.toLocaleString('ne-NP')} ({row.pct}%)</span>
                  </div>
                  <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
                    <div className={`h-full ${row.color} rounded-full`} style={{ width: `${row.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Recent bookings table */}
      <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="px-5 py-4 border-b border-stone-100 bg-stone-50/50 flex justify-between items-center">
          <span className="font-semibold text-sm">Recent Reservations</span>
        </div>
        <div className="overflow-x-auto">
          {loading ? (
            <div className="animate-pulse bg-white h-32" />
          ) : recentBookings.length === 0 ? (
            <div className="text-center py-10 text-stone-400 text-xs">No recent bookings found.</div>
          ) : (
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="bg-stone-50/50 text-stone-500 border-b border-stone-100">
                  {['Guest', 'Property', 'Check-In / Out', 'Amount Paid', 'Status'].map((h) => (
                    <th key={h} className="px-5 py-3 text-[10px] font-bold uppercase tracking-wider">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {recentBookings.map((row) => {
                  const checkIn = new Date(row.check_in).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
                  const checkOut = new Date(row.check_out).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
                  const bId = row.id ?? row._id ?? '';
                  
                  return (
                    <tr key={bId} className="hover:bg-stone-50/50 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 bg-amber-50 text-amber-700 rounded-full flex items-center justify-center text-xs font-bold shrink-0 border border-amber-100">
                            {getUserName(row)[0].toUpperCase()}
                          </div>
                          <span className="font-semibold text-stone-900">{getUserName(row)}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-stone-700 font-medium">{getHotelName(row)}</td>
                      <td className="px-5 py-3.5 text-stone-400 text-xs">{checkIn} − {checkOut}</td>
                      <td className="px-5 py-3.5 font-bold text-stone-900">रू {row.total_price.toLocaleString('ne-NP')}</td>
                      <td className="px-5 py-3.5">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border capitalize ${STATUS_STYLES[row.status]}`}>
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
