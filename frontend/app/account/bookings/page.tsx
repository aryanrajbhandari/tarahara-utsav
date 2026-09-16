'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { bookingsApi, hotelsApi, roomsApi } from '@/lib/api';
import { useAuthStore } from '@/lib/stores';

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
  confirmed: 'bg-green-50 text-green-700 border border-green-200',
  pending:   'bg-amber-50 text-amber-700 border border-amber-200',
  cancelled: 'bg-red-50   text-red-600 border border-red-200',
  completed: 'bg-blue-50  text-blue-700 border border-blue-200',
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
    return r ? `${r.name} (#${r.room_number})` : 'Room Details Loading...';
  };

  async function handleCancel(id: string) {
    try {
      await bookingsApi.cancel(id, 'Cancelled by guest');
      setBookings(prev => prev.map(b => ((b.id === id || b._id === id) ? { ...b, status: 'cancelled' } : b)));
      toast.success('Reservation cancelled successfully.');
    } catch (e: any) {
      toast.error(e?.response?.data?.detail ?? 'Could not cancel reservation.');
    }
    setCancellingId(null);
  }

  return (
    <div className="pt-[60px] max-w-4xl mx-auto px-6 py-12 space-y-8">
      <div>
        <h1 className="font-serif text-3xl font-light">My Reservations</h1>
        <p className="text-stone-400 text-xs mt-1">Review check-in guidelines, dates, invoice totals, and booking statuses</p>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white border border-stone-200 rounded-3xl p-6 animate-pulse h-32" />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="text-center py-20 text-stone-400 bg-white border border-stone-200 rounded-3xl shadow-sm">
          <p className="text-4xl mb-4">🏨</p>
          <p className="font-serif text-lg text-stone-700">No lodging bookings found</p>
          <p className="text-stone-400 text-xs mt-1">Plan your premium trip to Tarahara today!</p>
          <button onClick={() => router.push('/hotels')} className="mt-5 bg-stone-900 text-amber-400 font-semibold py-2 px-5 rounded-xl border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all text-xs">
            Browse Luxury Hotels →
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {bookings.map((b, i) => {
            const bookingId = b.id ?? b._id ?? '';
            const hotel = getHotel(b.hotel_id);
            const hotelName = (b as any).hotel_name ?? hotel?.name ?? 'Hotel';
            const hotelImg = (b as any).hotel_image ?? hotel?.cover_image;
            const roomDetails = (b as any).room_name ? `${(b as any).room_name} (#${(b as any).room_number ?? '—'})` : getRoomNumber(b.room_id);
            const checkInDate = new Date(b.check_in).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
            const checkOutDate = new Date(b.check_out).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

            return (
              <motion.div key={bookingId} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                className="bg-white border border-stone-200 rounded-3xl overflow-hidden shadow-sm flex flex-col md:flex-row">
                
                {/* Hotel Thumbnail */}
                <div className="w-full md:w-48 aspect-[4/3] md:aspect-auto relative bg-stone-50 border-b md:border-b-0 md:border-r border-stone-200 shrink-0">
                  {hotelImg ? (
                    <img src={hotelImg} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-4xl">🏨</div>
                  )}
                </div>

                {/* Details */}
                <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-2 flex-wrap">
                      <h2 className="font-semibold text-stone-900 text-lg">{hotelName}</h2>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${STATUS_STYLE[b.status]}`}>{b.status}</span>
                    </div>
                    <p className="text-xs font-semibold text-amber-600 mb-3">{roomDetails}</p>
                    
                    <div className="grid grid-cols-2 gap-4 text-xs text-stone-500 max-w-md">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-stone-400 block">Check-In</span>
                        <span className="font-semibold text-stone-700">{checkInDate}</span>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-stone-400 block">Check-Out</span>
                        <span className="font-semibold text-stone-700">{checkOutDate}</span>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-stone-400 block">Guests & Nights</span>
                        <span className="text-stone-700 font-medium">{b.guests} {b.guests === 1 ? 'guest' : 'guests'} · {b.nights} {b.nights === 1 ? 'night' : 'nights'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-stone-400 block">Receipt ID</span>
                        <span className="font-mono text-stone-700 uppercase">#{bookingId.slice(-8)}</span>
                      </div>
                    </div>
                    
                    {b.special_requests && (
                      <div className="mt-3 text-xs bg-stone-50 border border-stone-100 rounded-xl p-2.5 text-stone-500 italic">
                        <span className="font-bold text-[9px] uppercase tracking-wider text-stone-400 block not-italic mb-0.5">Instructions</span>
                        "{b.special_requests}"
                      </div>
                    )}
                  </div>

                  <div className="flex justify-between items-end border-t border-stone-100 pt-4 mt-2">
                    <div>
                      <p className="text-[10px] uppercase font-bold text-stone-400 block">{b.status === 'pending' ? 'Amount Due' : 'Amount Paid'}</p>
                      <p className="font-bold text-xl text-stone-900 font-serif">Rs. {b.total_price}</p>
                    </div>

                    <div className="flex items-center gap-3">
                      {b.status === 'pending' && (
                        <button
                          onClick={() => router.push(`/checkout?booking_id=${bookingId}&amount=${b.total_price}&type=booking`)}
                          className="bg-stone-900 text-amber-400 font-semibold px-4 py-2 rounded-xl text-xs hover:bg-amber-400 hover:text-stone-900 transition-all shadow-sm"
                        >
                          Pay Now →
                        </button>
                      )}
                      {(b.status === 'pending' || b.status === 'confirmed') && (
                        cancellingId === bookingId ? (
                          <div className="flex gap-2">
                            <button onClick={() => handleCancel(bookingId)} className="text-[10px] font-bold bg-red-600 text-white px-3 py-1.5 rounded-xl hover:bg-red-700 transition">Confirm Cancel</button>
                            <button onClick={() => setCancellingId(null)} className="text-[10px] font-bold border border-stone-200 px-3 py-1.5 rounded-xl hover:bg-stone-50 transition">Keep</button>
                          </div>
                        ) : (
                          <button onClick={() => setCancellingId(bookingId)} className="text-xs text-red-500 font-medium hover:underline">Cancel Reservation</button>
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
  );
}
