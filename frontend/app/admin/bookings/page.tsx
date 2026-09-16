'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { adminApi } from '@/lib/api';
import EmptyState from '@/components/shared/EmptyState';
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
  payment_id?: string;
  special_requests?: string;
  cancellation_reason?: string;
  created_at: string;
  guest_name?: string;
  guest_email?: string;
  hotel_name?: string;
  room_name?: string;
  room_number?: string;
}

export default function AdminBookingsPage() {
  const { user } = useAuthStore();
  const isHotelOwner = user?.role === 'hotel_owner';

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [hotels, setHotels] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Cancel booking modal state
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelBookingId, setCancelBookingId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Modal State for viewing details
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);

  useEffect(() => {
    if (user) {
      fetchData();
    }
  }, [user]);

  const fetchData = async () => {
    setLoading(true);
    try {
      if (isHotelOwner) {
        // Skip user list API call as hotel owner has no rights to view all users
        const [bookingsRes, hotelsRes] = await Promise.all([
          adminApi.listBookings({ limit: 100 }),
          adminApi.listHotels({ limit: 100 }),
        ]);
        const hotelsList = hotelsRes.data.data ?? [];
        setBookings(bookingsRes.data.data ?? []);
        setHotels(hotelsList);
        setUsers([]);

        // Load ALL rooms from each hotel
        if (hotelsList.length > 0) {
          const allRooms: any[] = [];
          await Promise.allSettled(
            hotelsList.map(async (h: any) => {
              const hid = h.id ?? h._id ?? '';
              try {
                const r = await adminApi.getHotel(hid);
                const hotelRooms = r.data?.rooms ?? [];
                allRooms.push(...hotelRooms);
              } catch {}
            })
          );
          setRooms(allRooms);
        }
      } else {
        // Super Admin load
        const [bookingsRes, hotelsRes, usersRes] = await Promise.all([
          adminApi.listBookings({ limit: 100 }),
          adminApi.listHotels({ limit: 100 }),
          adminApi.listUsers({ limit: 200 })
        ]);
        const hotelsList = hotelsRes.data.data ?? [];
        setBookings(bookingsRes.data.data ?? []);
        setHotels(hotelsList);
        setUsers(usersRes.data.data ?? []);

        // Load ALL rooms from each hotel
        if (hotelsList.length > 0) {
          const allRooms: any[] = [];
          await Promise.allSettled(
            hotelsList.map(async (h: any) => {
              const hid = h.id ?? h._id ?? '';
              try {
                const r = await adminApi.getHotel(hid);
                const hotelRooms = r.data?.rooms ?? [];
                allRooms.push(...hotelRooms);
              } catch {}
            })
          );
          setRooms(allRooms);
        }
      }
    } catch (err: any) {
      toast.error('Failed to load bookings database.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getUserName = (booking: Booking) => {
    if (booking.guest_name) return booking.guest_name;
    const u = users.find(x => (x.id === booking.user_id || x._id === booking.user_id));
    return u ? `${u.first_name} ${u.last_name}` : `ID: ...${booking.user_id.slice(-6).toUpperCase()}`;
  };

  const getUserEmail = (booking: Booking) => {
    if (booking.guest_email) return booking.guest_email;
    const u = users.find(x => (x.id === booking.user_id || x._id === booking.user_id));
    return u ? u.email : '—';
  };

  const getHotelName = (booking: Booking) => {
    if (booking.hotel_name) return booking.hotel_name;
    const h = hotels.find(x => (x.id === booking.hotel_id || x._id === booking.hotel_id));
    return h ? h.name : 'Unknown Hotel';
  };

  const getRoomNumber = (booking: Booking) => {
    if (booking.room_name) {
      return `${booking.room_name} (#${booking.room_number || '—'})`;
    }
    const r = rooms.find(x => (x.id === booking.room_id || x._id === booking.room_id));
    return r ? `${r.name} (#${r.room_number})` : 'Unknown Room';
  };

  const handleConfirmBooking = async (id: string) => {
    setActionLoading(id);
    try {
      await adminApi.updateBookingStatus(id, 'confirmed');
      setBookings(prev => prev.map(b => ((b.id === id || b._id === id) ? { ...b, status: 'confirmed' } : b)));
      toast.success('Booking confirmed successfully.');
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to confirm booking.');
    } finally {
      setActionLoading(null);
    }
  };

  const openCancelModal = (id: string) => {
    setCancelBookingId(id);
    setCancelReason('');
    setCancelModalOpen(true);
  };

  const handleCancelBooking = async () => {
    if (!cancelBookingId) return;
    const id = cancelBookingId;
    setCancelModalOpen(false);
    setActionLoading(id);
    try {
      await adminApi.updateBookingStatus(id, 'cancelled', cancelReason);
      setBookings(prev => prev.map(b => ((b.id === id || b._id === id) ? { ...b, status: 'cancelled', cancellation_reason: cancelReason } : b)));
      toast.success('Booking cancelled.');
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to cancel booking.');
    } finally {
      setActionLoading(null);
      setCancelBookingId(null);
      setCancelReason('');
    }
  };

  const getStatusBadge = (status: Booking['status']) => {
    switch (status) {
      case 'confirmed':
        return 'bg-green-50 text-green-700 border border-green-200';
      case 'cancelled':
        return 'bg-red-50 text-red-600 border border-red-200';
      case 'completed':
        return 'bg-blue-50 text-blue-700 border border-blue-200';
      case 'pending':
      default:
        return 'bg-amber-50 text-amber-700 border border-amber-200';
    }
  };

  const openDetails = (booking: Booking) => {
    setSelectedBooking(booking);
    setDetailsModalOpen(true);
  };

  return (
    <div className="p-7">
      {/* Header */}
      <div className="mb-8">
        <h1 className="font-serif text-3xl font-light">Reservations & Bookings</h1>
        <p className="text-stone-400 text-xs mt-1">Review guest check-ins, room assignments, and payments</p>
      </div>

      {/* Bookings Table */}
      {loading ? (
        <div className="animate-pulse bg-white rounded-3xl h-64 border border-stone-200" />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon="📅"
          title="No bookings recorded"
          description="There are currently no hotel bookings recorded. As customers place reservations, they will show up here."
          accentColor="amber"
        />
      ) : (
        <div className="bg-white border border-stone-200 rounded-3xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm admin-table border-collapse">
              <thead>
                <tr className="bg-stone-50/75 border-b border-stone-100 text-stone-500 text-left">
                  <th className="p-4 pl-6 font-medium text-xs uppercase tracking-wide">Booking ID</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Guest</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Hotel & Room</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Check-in / Out</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Pricing</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Status</th>
                  <th className="p-4 pr-6 font-medium text-xs uppercase tracking-wide text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {bookings.map((booking) => {
                  const bookingId = booking.id ?? booking._id ?? '';
                  const guestName = getUserName(booking);
                  const guestEmail = getUserEmail(booking);
                  const hotelName = getHotelName(booking);
                  const roomDetails = getRoomNumber(booking);

                  const checkInDate = new Date(booking.check_in).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
                  const checkOutDate = new Date(booking.check_out).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

                  return (
                    <tr key={bookingId} className="hover:bg-stone-50/30 transition-colors">
                      <td className="p-4 pl-6 font-mono text-xs font-bold text-stone-700 uppercase">
                        #{bookingId.slice(-8).toUpperCase()}
                      </td>
                      <td className="p-4">
                        <p className="font-semibold text-stone-900">{guestName}</p>
                        <p className="text-[10px] text-stone-400">{guestEmail}</p>
                      </td>
                      <td className="p-4">
                        <p className="font-semibold text-stone-900">{hotelName}</p>
                        <p className="text-[10px] text-stone-400">{roomDetails}</p>
                      </td>
                      <td className="p-4 text-xs text-stone-600">
                        <p className="font-medium text-stone-900">{checkInDate} − {checkOutDate}</p>
                        <p className="text-[10px] text-stone-400">{booking.nights} {booking.nights === 1 ? 'night' : 'nights'} · {booking.guests} {booking.guests === 1 ? 'guest' : 'guests'}</p>
                      </td>
                      <td className="p-4 font-bold text-stone-900">
                        रू {booking.total_price.toLocaleString('ne-NP')}
                      </td>
                      <td className="p-4">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${getStatusBadge(booking.status)}`}>
                          {booking.status}
                        </span>
                      </td>
                      <td className="p-4 pr-6 text-right space-x-2">
                        <button onClick={() => openDetails(booking)} className="text-stone-600 hover:text-stone-900 text-xs font-semibold underline">Details</button>
                        
                        {booking.status === 'pending' && (
                          <>
                            <button
                              disabled={actionLoading === bookingId}
                              onClick={() => handleConfirmBooking(bookingId)}
                              className="text-green-600 hover:text-green-800 text-xs font-medium"
                            >
                              {actionLoading === bookingId ? '...' : 'Confirm'}
                            </button>
                            <button
                              disabled={actionLoading === bookingId}
                              onClick={() => openCancelModal(bookingId)}
                              className="text-red-500 hover:text-red-700 text-xs font-medium"
                            >
                              Cancel
                            </button>
                          </>
                        )}
                        {booking.status === 'confirmed' && (
                          <button
                            disabled={actionLoading === bookingId}
                            onClick={() => openCancelModal(bookingId)}
                            className="text-red-500 hover:text-red-700 text-xs font-medium"
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Details Viewer Modal */}
      <AnimatePresence>
        {detailsModalOpen && selectedBooking && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setDetailsModalOpen(false)} className="fixed inset-0 bg-stone-950/40 backdrop-blur-sm" />

            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border border-stone-200 rounded-3xl w-full max-w-xl overflow-hidden shadow-2xl relative z-10 max-h-[85vh] flex flex-col"
            >
              {/* Modal Header */}
              <div className="px-6 py-5 border-b border-stone-100 flex justify-between items-center bg-stone-50/50">
                <div>
                  <h3 className="font-serif text-lg">Booking Statement</h3>
                  <p className="text-stone-400 text-[10px] mt-0.5">Booking ID: <span className="font-mono text-stone-600">{(selectedBooking.id ?? selectedBooking._id ?? '').toUpperCase()}</span></p>
                </div>
                <button onClick={() => setDetailsModalOpen(false)} className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 hover:bg-stone-200 transition-colors text-xs">✕</button>
              </div>

              {/* Modal Content */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                
                {/* Guest details */}
                <div className="bg-stone-50 rounded-2xl p-4 border border-stone-100">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-2">Guest Profile</p>
                  <p className="font-semibold text-stone-900 text-sm">{getUserName(selectedBooking)}</p>
                  <p className="text-stone-500 text-xs mt-0.5">{getUserEmail(selectedBooking)}</p>
                  <p className="text-[10px] text-stone-400 mt-2 font-mono uppercase">User Ref: {selectedBooking.user_id}</p>
                </div>

                {/* Hotel and room */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[9px] font-bold uppercase tracking-wider text-stone-400 block mb-1">Lodging Property</label>
                    <p className="font-semibold text-stone-900 text-sm">{getHotelName(selectedBooking)}</p>
                  </div>
                  <div>
                    <label className="text-[9px] font-bold uppercase tracking-wider text-stone-400 block mb-1">Room Assignment</label>
                    <p className="font-semibold text-stone-900 text-sm">{getRoomNumber(selectedBooking)}</p>
                  </div>
                </div>

                {/* Reservation Timeline */}
                <div className="grid grid-cols-3 gap-4 border-t border-b border-stone-100 py-4">
                  <div>
                    <label className="text-[9px] font-bold uppercase tracking-wider text-stone-400 block mb-1">Check-In</label>
                    <p className="font-semibold text-stone-900 text-sm">{new Date(selectedBooking.check_in).toLocaleDateString()}</p>
                  </div>
                  <div>
                    <label className="text-[9px] font-bold uppercase tracking-wider text-stone-400 block mb-1">Check-Out</label>
                    <p className="font-semibold text-stone-900 text-sm">{new Date(selectedBooking.check_out).toLocaleDateString()}</p>
                  </div>
                  <div>
                    <label className="text-[9px] font-bold uppercase tracking-wider text-stone-400 block mb-1">Stay Duration</label>
                    <p className="font-semibold text-stone-900 text-sm">{selectedBooking.nights} nights</p>
                  </div>
                </div>

                {/* Pricing and Payment */}
                <div className="space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Financial Ledger</p>
                  <div className="flex justify-between text-xs text-stone-600">
                    <span>Base rate per night:</span>
                    <span className="font-semibold">रू {selectedBooking.base_price.toLocaleString('ne-NP')}</span>
                  </div>
                  <div className="flex justify-between text-xs text-stone-600">
                    <span>Nights booked:</span>
                    <span className="font-semibold">x {selectedBooking.nights}</span>
                  </div>
                  <div className="flex justify-between text-sm text-stone-900 font-bold border-t border-stone-100 pt-2">
                    <span>Total Amount Paid:</span>
                    <span className="text-amber-600">रू {selectedBooking.total_price.toLocaleString('ne-NP')}</span>
                  </div>
                  {selectedBooking.payment_id && (
                    <p className="text-[10px] text-stone-400 mt-2 font-mono">Payment Gateway ID: {selectedBooking.payment_id}</p>
                  )}
                </div>

                {/* Special Requests */}
                {selectedBooking.special_requests && (
                  <div className="bg-amber-50/50 border border-amber-200/50 rounded-2xl p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800 mb-1">Special Instructions</p>
                    <p className="text-stone-700 text-xs italic">"{selectedBooking.special_requests}"</p>
                  </div>
                )}

                {/* Cancellation Details */}
                {selectedBooking.status === 'cancelled' && (
                  <div className="bg-red-50/50 border border-red-200/50 rounded-2xl p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-red-800 mb-1">Cancellation Log</p>
                    <p className="text-stone-700 text-xs">
                      <span className="font-semibold">Reason:</span> {selectedBooking.cancellation_reason || 'No specific reason logged.'}
                    </p>
                  </div>
                )}

              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Cancel Booking Modal */}
      <AnimatePresence>
        {cancelModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setCancelModalOpen(false)} className="fixed inset-0 bg-stone-950/50 backdrop-blur-sm" />

            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 10 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 10 }}
              className="bg-white border border-stone-200 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl relative z-10"
            >
              <div className="px-6 py-5 border-b border-stone-100 flex justify-between items-center">
                <div>
                  <h3 className="font-serif text-lg font-light text-stone-900">Cancel Booking</h3>
                  <p className="text-stone-400 text-[10px] mt-0.5">Provide a reason for cancellation (optional)</p>
                </div>
                <button onClick={() => setCancelModalOpen(false)} className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 hover:bg-stone-200 transition-colors text-xs">✕</button>
              </div>

              <div className="p-6 space-y-4">
                <div className="bg-red-50 border border-red-200/60 rounded-2xl p-4">
                  <p className="text-red-700 text-xs font-medium">⚠️ This action will mark the booking as cancelled. The guest will be notified.</p>
                </div>
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Cancellation Reason</label>
                  <textarea
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="e.g., Guest requested cancellation, No-show, Duplicate booking..."
                    rows={3}
                    className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-red-300 transition resize-none"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setCancelModalOpen(false)}
                    className="border border-stone-200 text-stone-600 text-xs font-medium py-2.5 px-5 rounded-xl hover:bg-stone-50 transition-all"
                  >
                    Keep Booking
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelBooking}
                    className="bg-red-600 text-white font-semibold text-xs py-2.5 px-6 rounded-xl hover:bg-red-700 transition-all"
                  >
                    Confirm Cancellation
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
