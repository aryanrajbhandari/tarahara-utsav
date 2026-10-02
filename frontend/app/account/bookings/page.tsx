'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { bookingsApi, hotelsApi, roomsApi } from '@/lib/api';
import { useAuthStore } from '@/lib/stores';
import Link from 'next/link';

interface Booking {
  id?: string;
  _id?: string;
  user_id: string;
  hotel_id: string;
  room_id: string;
  check_in: string;
  check_out: string;
  guests: number;
  nights: number;
  base_price: number;
  total_price: number;
  status: 'pending' | 'confirmed' | 'cancelled' | 'completed';
  special_requests?: string;
  cancellation_reason?: string;
  created_at: string;
}

const STATUS_STYLE: Record<string, string> = {
  confirmed: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  pending:   'bg-amber-50 text-amber-800 border border-amber-200',
  cancelled: 'bg-red-50 text-red-700 border border-red-200',
  completed: 'bg-stone-100 text-stone-700 border border-stone-200',
};

export default function MyBookingsPage() {
  const { isAuthenticated } = useAuthStore();
  const router = useRouter();
  
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [hotels, setHotels] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    fetchData();
  }, [isAuthenticated, router]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [bookingsRes, hotelsRes, roomsRes] = await Promise.all([
        bookingsApi.my(),
        hotelsApi.list({ limit: 100 }),
        roomsApi.list({ limit: 1000 })
      ]);
      setBookings(bookingsRes.data.data ?? []);
      setHotels(hotelsRes.data.data ?? []);
      setRooms(roomsRes.data.data ?? []);
    } catch (err) {
      toast.error('Failed to load your reservations.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getHotel = (hotelId: string) => {
    return hotels.find(x => (x.id === hotelId || x._id === hotelId));
  };

  const getRoomNumber = (roomId: string) => {
    const r = rooms.find(x => (x.id === roomId || x._id === roomId));
    return r ? `${r.name}` : 'Banquet Hall Details';
  };

  async function handleCancel(id: string) {
    try {
      await bookingsApi.cancel(id, 'Cancelled by user');
      setBookings(prev => prev.map(b => ((b.id === id || b._id === id) ? { ...b, status: 'cancelled' } : b)));
      toast.success('Reservation cancelled successfully.');
    } catch (e: any) {
      toast.error(e?.response?.data?.detail ?? 'Could not cancel reservation.');
    }
    setCancellingId(null);
  }

  return (
    <div className="pt-28 pb-20 min-h-screen bg-[#FAF8F5]">
      <div className="max-w-5xl mx-auto px-6 sm:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E6E1D8]">
          <div>
            <span className="editorial-pretitle">Member Ledger</span>
            <h1 className="font-serif text-3xl sm:text-4xl font-light text-[#181716]">
              Party Palace &amp; Venue Bookings
            </h1>
            <p className="text-stone-500 text-xs sm:text-sm mt-1 font-light">
              Review reservation dates, venue spaces, attendee estimates, and invoices.
            </p>
          </div>
          <Link href="/account" className="text-xs text-[#A07840] hover:text-[#8A1F2D] font-medium transition-colors">
            ← Return to Member Desk
          </Link>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white border border-[#E6E1D8] rounded-[2px] p-6 animate-pulse h-36" />
            ))}
          </div>
        ) : bookings.length === 0 ? (
          <div className="text-center py-20 bg-white border border-[#E6E1D8] rounded-[2px]">
            <p className="text-4xl mb-3">🏛️</p>
            <h2 className="font-serif text-xl font-light text-[#181716]">No venue bookings found</h2>
            <p className="text-stone-500 text-xs sm:text-sm font-light mt-1 max-w-sm mx-auto">
              Looking for a celebration hall, wedding lawn, or event space in Tarahara?
            </p>
            <button
              onClick={() => router.push('/hotels')}
              className="mt-6 btn-resort-primary py-2.5 px-6 text-xs"
            >
              Explore Party Palaces →
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {bookings.map((b, i) => {
              const bookingId = b.id ?? b._id ?? '';
              const hotel = getHotel(b.hotel_id);
              const hotelName = (b as any).hotel_name ?? hotel?.name ?? 'Celebration Venue';
              const hotelImg = (b as any).hotel_image ?? hotel?.cover_image;
              const roomDetails = (b as any).room_name ? `${(b as any).room_name}` : getRoomNumber(b.room_id);
              const checkInDate = new Date(b.check_in).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
              const checkOutDate = new Date(b.check_out).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

              return (
                <motion.div
                  key={bookingId}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="bg-white border border-[#E6E1D8] rounded-[2px] overflow-hidden flex flex-col md:flex-row hover:border-[#C5A059] transition-all shadow-[0_2px_12px_rgba(0,0,0,0.02)]"
                >
                  {/* Venue Thumbnail */}
                  <div className="w-full md:w-56 aspect-[16/10] md:aspect-auto relative bg-stone-900 border-b md:border-b-0 md:border-r border-[#E6E1D8] shrink-0">
                    {hotelImg ? (
                      <img src={hotelImg} alt={hotelName} className="w-full h-full object-cover" />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center text-4xl text-white/30">
                        🏛️
                      </div>
                    )}
                  </div>

                  {/* Details */}
                  <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between gap-5">
                    <div>
                      <div className="flex items-center justify-between gap-3 mb-2 flex-wrap">
                        <h2 className="font-serif text-xl sm:text-2xl font-light text-[#181716]">{hotelName}</h2>
                        <span className={`text-[9px] uppercase tracking-wider font-semibold px-2.5 py-1 rounded-[1px] ${STATUS_STYLE[b.status]}`}>
                          {b.status}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-[#A07840] mb-4">
                        Space: {roomDetails}
                      </p>
                      
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs text-stone-500 font-light">
                        <div>
                          <span className="text-[9px] uppercase tracking-wider font-medium text-stone-400 block mb-0.5">Start Date</span>
                          <span className="font-medium text-[#181716]">{checkInDate}</span>
                        </div>
                        <div>
                          <span className="text-[9px] uppercase tracking-wider font-medium text-stone-400 block mb-0.5">End Date</span>
                          <span className="font-medium text-[#181716]">{checkOutDate}</span>
                        </div>
                        <div>
                          <span className="text-[9px] uppercase tracking-wider font-medium text-stone-400 block mb-0.5">Guests &amp; Days</span>
                          <span className="font-medium text-[#181716]">{b.guests} guests · {b.nights} {b.nights === 1 ? 'day' : 'days'}</span>
                        </div>
                        <div>
                          <span className="text-[9px] uppercase tracking-wider font-medium text-stone-400 block mb-0.5">Booking ID</span>
                          <span className="font-mono text-[#181716]">#{bookingId.slice(-8).toUpperCase()}</span>
                        </div>
                      </div>
                      
                      {b.special_requests && (
                        <div className="mt-4 text-xs bg-[#FAF8F5] border border-[#E6E1D8] rounded-[2px] p-3 text-stone-600 font-light">
                          <span className="font-semibold text-[9px] uppercase tracking-wider text-[#A07840] block mb-0.5">Special Event Notes</span>
                          "{b.special_requests}"
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap justify-between items-end border-t border-[#F0ECE4] pt-4 gap-4">
                      <div>
                        <p className="text-[9px] uppercase tracking-wider text-stone-400 block">
                          {b.status === 'pending' ? 'Amount Due' : 'Amount Paid'}
                        </p>
                        <p className="font-serif text-2xl font-light text-[#181716]">
                          Rs. {b.total_price.toLocaleString()}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        {b.status === 'pending' && (
                          <button
                            onClick={() => router.push(`/checkout?booking_id=${bookingId}&amount=${b.total_price}&type=booking`)}
                            className="btn-resort-primary py-2 px-4 text-xs"
                          >
                            Pay Securely →
                          </button>
                        )}
                        {(b.status === 'pending' || b.status === 'confirmed') && (
                          cancellingId === bookingId ? (
                            <div className="flex gap-2">
                              <button
                                onClick={() => handleCancel(bookingId)}
                                className="text-[10px] uppercase tracking-wider font-semibold bg-red-700 text-white px-3 py-1.5 rounded-[1px] hover:bg-red-800 transition"
                              >
                                Confirm Cancel
                              </button>
                              <button
                                onClick={() => setCancellingId(null)}
                                className="text-[10px] uppercase tracking-wider font-semibold border border-[#E6E1D8] px-3 py-1.5 rounded-[1px] hover:bg-stone-50 transition"
                              >
                                Keep
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setCancellingId(bookingId)}
                              className="text-xs text-red-600 hover:text-red-800 font-light transition-colors"
                            >
                              Cancel Booking
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
