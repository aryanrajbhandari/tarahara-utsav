'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { ticketsApi, eventsApi } from '@/lib/api';
import { useAuthStore } from '@/lib/stores';
import type { Ticket } from '@/types';

const STATUS_STYLE: Record<string, string> = {
  pending_payment: 'bg-amber-50 text-amber-700 border border-amber-200',
  active:          'bg-green-50 text-green-700 border border-green-200',
  used:            'bg-stone-100 text-stone-500 border border-stone-200',
  cancelled:       'bg-red-50 text-red-600 border border-red-200',
};

const STATUS_LABEL: Record<string, string> = {
  pending_payment: '⏳ Payment Pending',
  active:          '● Valid',
  used:            '✓ Used',
  cancelled:       '✕ Cancelled',
};

export default function MyTicketsPage() {
  const { isAuthenticated } = useAuthStore();
  const router = useRouter();

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [events, setEvents]   = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) { router.push('/login'); return; }
    fetchData();
  }, [isAuthenticated, router]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [ticketsRes, eventsRes] = await Promise.all([
        ticketsApi.my(),
        eventsApi.list({ limit: 200, upcoming: false }),
      ]);
      setTickets(ticketsRes.data.data ?? []);
      setEvents(eventsRes.data.data ?? []);
    } catch {
      toast.error('Failed to load your tickets.');
    } finally {
      setLoading(false);
    }
  };

  const getEvent = (eventId: string) => {
    return events.find(e => (e.id === eventId || e._id === eventId));
  };

  return (
    <div className="pt-[60px] max-w-4xl mx-auto px-6 py-12 space-y-8">
      <div>
        <h1 className="font-serif text-3xl font-light">My Tickets</h1>
        <p className="text-stone-400 text-xs mt-1">Access your event passes, QR codes, and attendance history</p>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white border border-stone-200 rounded-3xl p-6 animate-pulse h-32" />
          ))}
        </div>
      ) : tickets.length === 0 ? (
        /* ── Premium Empty State ────────────────────────────────── */
        <div className="text-center py-24 bg-white border border-stone-200 rounded-3xl shadow-sm">
          <div className="w-20 h-20 mx-auto mb-5 rounded-full bg-stone-50 border border-stone-100 flex items-center justify-center">
            <span className="text-4xl">🎫</span>
          </div>
          <p className="font-serif text-xl text-stone-800">No tickets purchased yet</p>
          <p className="text-stone-400 text-xs mt-1.5 max-w-xs mx-auto">Explore festivals, cultural events, and live experiences happening across Tarahara.</p>
          <button
            onClick={() => router.push('/events')}
            className="mt-6 bg-stone-900 text-amber-400 font-semibold py-2.5 px-6 rounded-xl border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all text-xs"
          >
            Explore Events →
          </button>
        </div>
      ) : (
        /* ── Ticket Cards ──────────────────────────────────────── */
        <div className="space-y-5">
          {tickets.map((t, i) => {
            const ticketId = (t as any).id ?? (t as any)._id ?? '';
            const event = getEvent(t.event_id);
            const isOpen = expanded === ticketId;

            const rawDate = event?.start_datetime ?? (t as any).event_date;
            const eventDate = rawDate
              ? new Date(rawDate).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
              : null;
            const eventTime = rawDate
              ? new Date(rawDate).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
              : null;
            const venueName = event?.venue ?? (t as any).venue;
            const eventTitle = event?.title ?? (t as any).event_title ?? 'Event Ticket';

            return (
              <motion.div
                key={ticketId}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="bg-white border border-stone-200 rounded-3xl overflow-hidden shadow-sm flex flex-col md:flex-row"
              >
                {/* ── Event Cover Image ────────────── */}
                <div className="w-full md:w-48 aspect-[4/3] md:aspect-auto relative bg-stone-50 border-b md:border-b-0 md:border-r border-stone-200 shrink-0">
                  {event?.cover_image ? (
                    <img src={event.cover_image} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="text-center">
                        <span className="text-4xl block mb-1">🎭</span>
                        <span className="text-[10px] text-stone-300 font-medium">Event</span>
                      </div>
                    </div>
                  )}
                  {/* Ticket status overlay on image */}
                  <div className="absolute top-3 left-3">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full backdrop-blur-sm ${STATUS_STYLE[t.status]}`}>
                      {STATUS_LABEL[t.status] || t.status}
                    </span>
                  </div>
                </div>

                {/* ── Ticket Details ───────────────── */}
                <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-2 flex-wrap">
                      <h2 className="font-semibold text-stone-900 text-lg">{eventTitle}</h2>
                    </div>

                    {/* Ticket category pill */}
                    <p className="text-xs font-semibold text-amber-600 mb-3">
                      {t.category_name} · {t.quantity} {t.quantity === 1 ? 'ticket' : 'tickets'}
                    </p>

                    {/* Info grid */}
                    <div className="grid grid-cols-2 gap-4 text-xs text-stone-500 max-w-md">
                      {eventDate && (
                        <div>
                          <span className="text-[10px] uppercase font-bold text-stone-400 block">Event Date</span>
                          <span className="font-semibold text-stone-700">{eventDate}</span>
                        </div>
                      )}
                      {eventTime && (
                        <div>
                          <span className="text-[10px] uppercase font-bold text-stone-400 block">Time</span>
                          <span className="font-semibold text-stone-700">{eventTime}</span>
                        </div>
                      )}
                      {venueName && (
                        <div>
                          <span className="text-[10px] uppercase font-bold text-stone-400 block">Venue</span>
                          <span className="font-medium text-stone-700">{venueName}</span>
                        </div>
                      )}
                      <div>
                        <span className="text-[10px] uppercase font-bold text-stone-400 block">Attendee</span>
                        <span className="font-medium text-stone-700">{t.attendee_name}</span>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-stone-400 block">Ticket #</span>
                        <span className="font-mono text-stone-700 uppercase">{t.ticket_number}</span>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-stone-400 block">Unit Price</span>
                        <span className="font-medium text-stone-700">Rs. {t.unit_price}</span>
                      </div>
                    </div>
                  </div>

                  {/* Footer: Total + QR toggle / Complete Payment */}
                  <div className="flex justify-between items-end border-t border-stone-100 pt-4 mt-2">
                    <div>
                      <p className="text-[10px] uppercase font-bold text-stone-400 block">{t.status === 'pending_payment' ? 'Amount Due' : 'Amount Paid'}</p>
                      <p className="font-bold text-xl text-stone-900 font-serif">Rs. {t.total_price}</p>
                    </div>

                    {t.status === 'pending_payment' ? (
                      <button
                        onClick={() => router.push(`/checkout?booking_id=${ticketId}&amount=${t.total_price}&type=ticket`)}
                        className="bg-stone-900 text-amber-400 font-semibold px-4 py-2 rounded-xl text-xs hover:bg-amber-400 hover:text-stone-900 transition-all shadow-sm"
                      >
                        Complete Payment →
                      </button>
                    ) : t.status === 'active' || t.status === 'used' ? (
                      <button
                        onClick={() => setExpanded(isOpen ? null : ticketId)}
                        className="flex items-center gap-1.5 text-xs font-medium text-amber-600 hover:text-amber-700 transition-colors"
                      >
                        {isOpen ? 'Hide Pass' : 'View Pass'}
                        <svg
                          width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                          className={`transition-transform ${isOpen ? 'rotate-180' : ''}`}
                        >
                          <path d="M3 4.5L6 7.5L9 4.5" />
                        </svg>
                      </button>
                    ) : null}
                  </div>

                  {/* ── QR Code Panel ─────────────── */}
                  <AnimatePresence>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        className="overflow-hidden"
                      >
                        <div className="bg-stone-50 rounded-2xl border border-stone-200 p-6 text-center">
                          {/* Ticket pass design */}
                          <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-6 max-w-xs mx-auto">
                            <p className="text-[10px] uppercase font-bold tracking-widest text-stone-400 mb-1">
                              Event Pass
                            </p>
                            <p className="font-serif text-lg font-semibold text-stone-900 mb-4">
                              {event?.title ?? 'Event'}
                            </p>

                            {/* Dashed divider */}
                            <div className="border-t border-dashed border-stone-200 my-4 relative">
                              <div className="absolute -left-9 -top-3 w-6 h-6 bg-stone-50 rounded-full" />
                              <div className="absolute -right-9 -top-3 w-6 h-6 bg-stone-50 rounded-full" />
                            </div>

                            {t.qr_code ? (
                              <img src={t.qr_code} alt="QR Code" className="w-36 h-36 mx-auto rounded-xl bg-white p-1 shadow-sm border border-stone-100" />
                            ) : (
                              <div className="w-36 h-36 mx-auto rounded-xl bg-stone-100 border border-stone-200 flex items-center justify-center">
                                <span className="text-stone-300 text-xs font-medium">QR unavailable</span>
                              </div>
                            )}

                            <p className="text-xs font-mono text-stone-500 mt-3 tracking-wider">{t.ticket_number}</p>
                            <p className="text-[10px] text-stone-400 mt-1">Scan at venue entrance</p>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
