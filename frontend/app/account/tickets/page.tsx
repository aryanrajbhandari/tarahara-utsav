'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { ticketsApi, eventsApi } from '@/lib/api';
import { useAuthStore } from '@/lib/stores';
import type { Ticket } from '@/types';
import Link from 'next/link';

const STATUS_STYLE: Record<string, string> = {
  pending_payment: 'bg-amber-50 text-amber-800 border border-amber-200',
  active:          'bg-emerald-50 text-emerald-800 border border-emerald-200',
  used:            'bg-stone-100 text-stone-600 border border-stone-200',
  cancelled:       'bg-red-50 text-red-700 border border-red-200',
};

const STATUS_LABEL: Record<string, string> = {
  pending_payment: 'Payment Pending',
  active:          '● Valid Pass',
  used:            '✓ Admitted',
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
    <div className="pt-28 pb-20 min-h-screen bg-[#FAF8F5]">
      <div className="max-w-5xl mx-auto px-6 sm:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E6E1D8]">
          <div>
            <span className="editorial-pretitle">Digital Passes</span>
            <h1 className="font-serif text-3xl sm:text-4xl font-light text-[#181716]">
              Event Passes &amp; QR Codes
            </h1>
            <p className="text-stone-500 text-xs sm:text-sm mt-1 font-light">
              Official digital admission tickets and check-in codes for Tarahara Utsav events.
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
        ) : tickets.length === 0 ? (
          <div className="text-center py-20 bg-white border border-[#E6E1D8] rounded-[2px]">
            <p className="text-4xl mb-3">🎟️</p>
            <h2 className="font-serif text-xl font-light text-[#181716]">No event passes purchased yet</h2>
            <p className="text-stone-500 text-xs sm:text-sm font-light mt-1 max-w-sm mx-auto">
              Explore concerts, cultural celebrations, and community gatherings happening across Tarahara.
            </p>
            <button
              onClick={() => router.push('/events')}
              className="mt-6 btn-resort-primary py-2.5 px-6 text-xs"
            >
              Explore Events →
            </button>
          </div>
        ) : (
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
              const eventTitle = event?.title ?? (t as any).event_title ?? 'Event Pass';

              return (
                <motion.div
                  key={ticketId}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="bg-white border border-[#E6E1D8] rounded-[2px] overflow-hidden flex flex-col md:flex-row hover:border-[#C5A059] transition-all shadow-[0_2px_12px_rgba(0,0,0,0.02)]"
                >
                  {/* Event Cover Image */}
                  <div className="w-full md:w-56 aspect-[16/10] md:aspect-auto relative bg-[#0E0F12] border-b md:border-b-0 md:border-r border-[#E6E1D8] shrink-0">
                    {event?.cover_image ? (
                      <img src={event.cover_image} alt={eventTitle} className="w-full h-full object-cover" />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center text-4xl text-white/30">
                        🎭
                      </div>
                    )}
                    <div className="absolute top-3 left-3">
                      <span className={`text-[9px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-[1px] ${STATUS_STYLE[t.status]}`}>
                        {STATUS_LABEL[t.status] || t.status}
                      </span>
                    </div>
                  </div>

                  {/* Ticket Details */}
                  <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between gap-5">
                    <div>
                      <div className="flex items-center justify-between gap-3 mb-2 flex-wrap">
                        <h2 className="font-serif text-xl sm:text-2xl font-light text-[#181716]">{eventTitle}</h2>
                      </div>

                      <p className="text-xs font-medium text-[#A07840] mb-4">
                        Pass Tier: {t.category_name} · {t.quantity} {t.quantity === 1 ? 'admission' : 'admissions'}
                      </p>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs text-stone-500 font-light">
                        {eventDate && (
                          <div>
                            <span className="text-[9px] uppercase tracking-wider font-medium text-stone-400 block mb-0.5">Date</span>
                            <span className="font-medium text-[#181716]">{eventDate}</span>
                          </div>
                        )}
                        {eventTime && (
                          <div>
                            <span className="text-[9px] uppercase tracking-wider font-medium text-stone-400 block mb-0.5">Time</span>
                            <span className="font-medium text-[#181716]">{eventTime}</span>
                          </div>
                        )}
                        {venueName && (
                          <div>
                            <span className="text-[9px] uppercase tracking-wider font-medium text-stone-400 block mb-0.5">Venue</span>
                            <span className="font-medium text-[#181716]">{venueName}</span>
                          </div>
                        )}
                        <div>
                          <span className="text-[9px] uppercase tracking-wider font-medium text-stone-400 block mb-0.5">Attendee</span>
                          <span className="font-medium text-[#181716]">{t.attendee_name}</span>
                        </div>
                        <div>
                          <span className="text-[9px] uppercase tracking-wider font-medium text-stone-400 block mb-0.5">Pass ID</span>
                          <span className="font-mono text-[#181716]">{t.ticket_number}</span>
                        </div>
                      </div>
                    </div>

                    {/* Footer: Price + QR view */}
                    <div className="flex flex-wrap justify-between items-end border-t border-[#F0ECE4] pt-4 gap-4">
                      <div>
                        <p className="text-[9px] uppercase tracking-wider text-stone-400 block">
                          {t.status === 'pending_payment' ? 'Amount Due' : 'Amount Paid'}
                        </p>
                        <p className="font-serif text-2xl font-light text-[#181716]">
                          Rs. {t.total_price.toLocaleString()}
                        </p>
                      </div>

                      {t.status === 'pending_payment' ? (
                        <button
                          onClick={() => router.push(`/checkout?booking_id=${ticketId}&amount=${t.total_price}&type=ticket`)}
                          className="btn-resort-primary py-2 px-4 text-xs"
                        >
                          Complete Payment →
                        </button>
                      ) : t.status === 'active' || t.status === 'used' ? (
                        <button
                          onClick={() => setExpanded(isOpen ? null : ticketId)}
                          className="btn-resort-outline py-2 px-4 text-xs flex items-center gap-2"
                        >
                          <span>{isOpen ? 'Hide Pass QR' : 'View Pass QR'}</span>
                          <span className={`transform transition-transform ${isOpen ? 'rotate-180' : ''}`}>▾</span>
                        </button>
                      ) : null}
                    </div>

                    {/* QR Code Panel */}
                    <AnimatePresence>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.25 }}
                          className="overflow-hidden pt-4"
                        >
                          <div className="bg-[#FAF8F5] border border-[#E6E1D8] p-6 text-center rounded-[2px]">
                            <div className="bg-white border border-[#E6E1D8] p-6 max-w-xs mx-auto rounded-[2px] shadow-sm">
                              <p className="text-[9px] uppercase tracking-[0.2em] font-semibold text-[#A07840] mb-1">
                                Admission Pass
                              </p>
                              <p className="font-serif text-base font-light text-[#181716] mb-4">
                                {event?.title ?? 'Event Pass'}
                              </p>

                              <div className="border-t border-dashed border-[#E6E1D8] my-4" />

                              {t.qr_code ? (
                                <img src={t.qr_code} alt="QR Code" className="w-36 h-36 mx-auto bg-white p-2 border border-[#E6E1D8]" />
                              ) : (
                                <div className="w-36 h-36 mx-auto bg-stone-100 border border-[#E6E1D8] flex items-center justify-center">
                                  <span className="text-stone-400 text-xs">QR unavailable</span>
                                </div>
                              )}

                              <p className="text-xs font-mono text-stone-600 mt-3">{t.ticket_number}</p>
                              <p className="text-[10px] text-stone-400 mt-1 uppercase tracking-wider font-light">Present at entrance gate</p>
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
    </div>
  );
}
