'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { adminApi } from '@/lib/api';
import EmptyState from '@/components/shared/EmptyState';
import { useAuthStore } from '@/lib/stores';

interface CelebrationBooking {
  id?: string;
  _id?: string;
  user_id: string;
  palace_id?: string;
  hall_id?: string;
  hotel_id?: string;
  room_id?: string;
  event_type?: string;
  check_in: string;
  check_out: string;
  guests: number;
  nights?: number;
  shift?: string;
  base_price: number;
  total_price: number;
  status: 'pending' | 'confirmed' | 'cancelled' | 'completed';
  payment_id?: string;
  special_requests?: string;
  cancellation_reason?: string;
  created_at: string;
  guest_name?: string;
  guest_email?: string;
  palace_name?: string;
  hall_name?: string;
  hotel_name?: string;
  room_name?: string;
}

export default function AdminBookingsPage() {
  const { user } = useAuthStore();
  const isPalaceOwner = user?.role === 'palace_owner' || user?.role === 'hotel_owner';

  const [bookings, setBookings] = useState<CelebrationBooking[]>([]);
  const [palaces, setPalaces] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  // Cancel booking modal
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelBookingId, setCancelBookingId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Details modal
  const [selectedBooking, setSelectedBooking] = useState<CelebrationBooking | null>(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);

  useEffect(() => {
    if (user) {
      fetchData();
    }
  }, [user]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const calls: Promise<any>[] = [
        adminApi.listBookings({ limit: 150 }),
        adminApi.listPalaces({ limit: 100 }),
      ];
      if (!isPalaceOwner) {
        calls.push(adminApi.listUsers({ limit: 200 }));
      }

      const results = await Promise.all(calls);
      setBookings(results[0].data?.data ?? []);
      setPalaces(results[1].data?.data ?? []);
      if (!isPalaceOwner && results[2]) {
        setUsers(results[2].data?.data ?? []);
      }
    } catch {
      toast.error('Failed to load celebration bookings.');
    } finally {
      setLoading(false);
    }
  };

  const getClientName = (b: CelebrationBooking) => {
    if (b.guest_name) return b.guest_name;
    const u = users.find((x) => x.id === b.user_id || x._id === b.user_id);
    return u ? `${u.first_name} ${u.last_name}` : `Client (...${(b.user_id || '').slice(-6)})`;
  };

  const getClientEmail = (b: CelebrationBooking) => {
    if (b.guest_email) return b.guest_email;
    const u = users.find((x) => x.id === b.user_id || x._id === b.user_id);
    return u ? u.email : '—';
  };

  const getPalaceName = (b: CelebrationBooking) => {
    if (b.palace_name) return b.palace_name;
    if (b.hotel_name) return b.hotel_name;
    const pTarget = b.palace_id || b.hotel_id;
    const p = palaces.find((x) => x.id === pTarget || x._id === pTarget);
    return p ? p.name : 'Celebration Palace';
  };

  const getHallName = (b: CelebrationBooking) => {
    if (b.hall_name) return b.hall_name;
    if (b.room_name) return b.room_name;
    return 'Main Banquet Hall';
  };

  const handleUpdateStatus = async (bookingId: string, newStatus: string, reason?: string) => {
    setActionLoading(bookingId);
    try {
      await adminApi.updateBookingStatus(bookingId, newStatus, reason);
      toast.success(`Booking status marked as ${newStatus}`);
      fetchData();
      if (cancelModalOpen) {
        setCancelModalOpen(false);
        setCancelReason('');
        setCancelBookingId(null);
      }
    } catch {
      toast.error('Failed to update booking status');
    } finally {
      setActionLoading(null);
    }
  };

  const openCancelModal = (bId: string) => {
    setCancelBookingId(bId);
    setCancelReason('');
    setCancelModalOpen(true);
  };

  const filteredBookings = bookings.filter((b) => {
    const palaceName = getPalaceName(b).toLowerCase();
    const clientName = getClientName(b).toLowerCase();
    const eventType = (b.event_type || 'Celebration').toLowerCase();
    const query = searchQuery.toLowerCase();

    const matchesSearch =
      palaceName.includes(query) ||
      clientName.includes(query) ||
      eventType.includes(query) ||
      (b.id || b._id || '').toLowerCase().includes(query);

    const matchesStatus =
      statusFilter === 'All' || b.status.toLowerCase() === statusFilter.toLowerCase();

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-stone-200/80 shadow-sm">
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900 tracking-tight flex items-center gap-2">
            <span>📅</span> Celebration & Banquet Bookings
          </h1>
          <p className="text-stone-500 text-sm mt-1">
            Manage reservation schedules for weddings, receptions, bratabandha, and banquets across party palaces.
          </p>
        </div>
        <button
          onClick={fetchData}
          className="px-4 py-2 text-sm font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-xl transition"
        >
          ↻ Refresh List
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-white p-4 rounded-xl border border-stone-200/70 shadow-xs">
        <div className="md:col-span-2">
          <input
            type="text"
            placeholder="Search by venue, client name, event type (Wedding, Reception...), or booking ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full px-3.5 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
          />
        </div>
        <div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
          >
            <option value="All">All Booking Statuses</option>
            <option value="pending">Pending Approval</option>
            <option value="confirmed">Confirmed</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="bg-white p-12 rounded-2xl border border-stone-200 text-center">
          <div className="w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-stone-500 text-sm">Loading celebration bookings...</p>
        </div>
      ) : filteredBookings.length === 0 ? (
        <EmptyState
          icon="📅"
          title="No Celebration Bookings Found"
          description={searchQuery ? 'Try adjusting your search criteria.' : 'No party palace bookings have been placed yet.'}
        />
      ) : (
        <div className="bg-white rounded-2xl border border-stone-200/80 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-stone-700">
              <thead className="bg-stone-50 border-b border-stone-200 text-xs font-semibold text-stone-500 uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3.5">Event & Party Palace</th>
                  <th className="px-4 py-3.5">Banquet Hall</th>
                  <th className="px-4 py-3.5">Event Dates</th>
                  <th className="px-4 py-3.5">Guests & Shift</th>
                  <th className="px-4 py-3.5">Host / Client</th>
                  <th className="px-4 py-3.5">Total Amount</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredBookings.map((b) => {
                  const bId = b.id || b._id || '';
                  const statusColors: Record<string, string> = {
                    pending: 'bg-amber-50 text-amber-800 border-amber-200',
                    confirmed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
                    completed: 'bg-blue-50 text-blue-800 border-blue-200',
                    cancelled: 'bg-rose-50 text-rose-800 border-rose-200',
                  };

                  return (
                    <tr key={bId} className="hover:bg-amber-50/20 transition-colors">
                      {/* Venue & Event */}
                      <td className="px-5 py-4">
                        <div className="font-semibold text-stone-900">{getPalaceName(b)}</div>
                        <div className="text-xs text-amber-700 font-medium mt-0.5 flex items-center gap-1">
                          <span>🎉</span> {b.event_type || 'Wedding / Celebration'}
                        </div>
                        <div className="text-[10px] font-mono text-stone-400 mt-0.5">
                          #{bId.slice(-8).toUpperCase()}
                        </div>
                      </td>

                      {/* Hall */}
                      <td className="px-4 py-4">
                        <div className="font-medium text-stone-800">{getHallName(b)}</div>
                      </td>

                      {/* Event Dates */}
                      <td className="px-4 py-4 text-xs">
                        <div className="font-medium text-stone-900">
                          {new Date(b.check_in).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </div>
                        {b.check_in !== b.check_out && (
                          <div className="text-stone-400 text-[11px]">
                            to {new Date(b.check_out).toLocaleDateString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </div>
                        )}
                      </td>

                      {/* Guests & Shift */}
                      <td className="px-4 py-4 text-xs">
                        <div className="font-bold text-stone-800 flex items-center gap-1">
                          <span>👥</span> {b.guests} guests
                        </div>
                        <div className="text-stone-400 text-[11px] mt-0.5">
                          {b.shift || 'Full Day'}
                        </div>
                      </td>

                      {/* Client */}
                      <td className="px-4 py-4 text-xs">
                        <div className="font-medium text-stone-900">{getClientName(b)}</div>
                        <div className="text-stone-400 text-[11px] truncate max-w-[140px]">
                          {getClientEmail(b)}
                        </div>
                      </td>

                      {/* Amount */}
                      <td className="px-4 py-4 font-bold text-stone-900">
                        Rs. {b.total_price?.toLocaleString()}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            statusColors[b.status] || 'bg-stone-100 text-stone-700'
                          }`}
                        >
                          {b.status.toUpperCase()}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => {
                              setSelectedBooking(b);
                              setDetailsModalOpen(true);
                            }}
                            className="px-2.5 py-1 text-xs font-medium bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg transition"
                          >
                            Details
                          </button>

                          {b.status === 'pending' && (
                            <button
                              onClick={() => handleUpdateStatus(bId, 'confirmed')}
                              disabled={actionLoading === bId}
                              className="px-2.5 py-1 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition"
                            >
                              Confirm
                            </button>
                          )}

                          {b.status !== 'cancelled' && b.status !== 'completed' && (
                            <button
                              onClick={() => openCancelModal(bId)}
                              disabled={actionLoading === bId}
                              className="px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg transition"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DETAILS MODAL */}
      <AnimatePresence>
        {detailsModalOpen && selectedBooking && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden my-8"
            >
              <div className="px-6 py-4 border-b border-stone-200 flex justify-between items-center bg-stone-50">
                <div>
                  <h3 className="font-serif font-bold text-stone-900 text-base">Celebration Reservation Details</h3>
                  <p className="text-xs text-stone-400 font-mono mt-0.5">
                    ID: {selectedBooking.id || selectedBooking._id}
                  </p>
                </div>
                <button
                  onClick={() => setDetailsModalOpen(false)}
                  className="text-stone-400 hover:text-stone-700 text-xl font-bold"
                >
                  ✕
                </button>
              </div>

              <div className="p-6 space-y-4 text-sm">
                <div className="bg-amber-50/60 p-4 rounded-xl border border-amber-200/60">
                  <div className="font-serif font-bold text-amber-950 text-base">
                    {getPalaceName(selectedBooking)}
                  </div>
                  <div className="text-xs text-amber-900 mt-1 font-medium">
                    Space: {getHallName(selectedBooking)}
                  </div>
                  <div className="text-xs text-amber-800/80 mt-0.5">
                    Event Type: <span className="font-semibold">{selectedBooking.event_type || 'Wedding / Reception'}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-stone-50 p-3 rounded-xl border border-stone-100">
                    <span className="text-[11px] text-stone-400 block uppercase">Event Date</span>
                    <span className="font-semibold text-stone-800">
                      {new Date(selectedBooking.check_in).toLocaleDateString(undefined, {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                  <div className="bg-stone-50 p-3 rounded-xl border border-stone-100">
                    <span className="text-[11px] text-stone-400 block uppercase">Guest Count</span>
                    <span className="font-semibold text-stone-800">
                      👥 {selectedBooking.guests} guests ({selectedBooking.shift || 'Full Day'})
                    </span>
                  </div>
                </div>

                <div className="bg-stone-50 p-3.5 rounded-xl border border-stone-100">
                  <span className="text-[11px] text-stone-400 block uppercase mb-1">Host & Contact</span>
                  <div className="font-semibold text-stone-900">{getClientName(selectedBooking)}</div>
                  <div className="text-xs text-stone-500">{getClientEmail(selectedBooking)}</div>
                </div>

                {selectedBooking.special_requests && (
                  <div className="bg-stone-50 p-3.5 rounded-xl border border-stone-100">
                    <span className="text-[11px] text-stone-400 block uppercase mb-1">Special Requirements</span>
                    <p className="text-xs text-stone-700">{selectedBooking.special_requests}</p>
                  </div>
                )}

                {selectedBooking.cancellation_reason && (
                  <div className="bg-rose-50 p-3.5 rounded-xl border border-rose-200">
                    <span className="text-[11px] text-rose-700 block uppercase font-bold mb-1">Cancellation Reason</span>
                    <p className="text-xs text-rose-800">{selectedBooking.cancellation_reason}</p>
                  </div>
                )}

                <div className="pt-2 border-t border-stone-200 flex justify-between items-center">
                  <span className="font-semibold text-stone-700">Total Celebration Hire</span>
                  <span className="text-xl font-bold text-amber-700">
                    Rs. {selectedBooking.total_price?.toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="px-6 py-3 bg-stone-50 border-t border-stone-200 flex justify-end">
                <button
                  onClick={() => setDetailsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-stone-700 bg-stone-200 hover:bg-stone-300 rounded-lg transition"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CANCEL MODAL */}
      <AnimatePresence>
        {cancelModalOpen && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden p-6 space-y-4"
            >
              <h3 className="font-serif font-bold text-stone-900 text-lg">
                Cancel Celebration Reservation
              </h3>
              <p className="text-xs text-stone-500">
                Please provide the reason for canceling this party palace reservation. The date will be unblocked on the banquet hall calendar.
              </p>
              <textarea
                rows={3}
                required
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Reason for cancellation..."
                className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCancelModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-lg"
                >
                  Keep Reservation
                </button>
                <button
                  type="button"
                  disabled={!cancelReason.trim()}
                  onClick={() => cancelBookingId && handleUpdateStatus(cancelBookingId, 'cancelled', cancelReason)}
                  className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-lg"
                >
                  Confirm Cancellation
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
