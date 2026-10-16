'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ticketsApi } from '@/lib/api';
import { useAuthStore } from '@/lib/stores';

interface CheckinData {
  ticket_number: string;
  attendee_name: string;
  attendee_email: string;
  attendee_phone?: string;
  category_name: string;
  quantity: number;
  total_price: number;
  status: 'active' | 'used' | 'cancelled';
  used_at?: string;
  event_title: string;
  venue: string;
  event_date?: string;
}

export default function TicketCheckinPage() {
  const { ticketNumber } = useParams<{ ticketNumber: string }>();
  const { user, isAuthenticated } = useAuthStore();
  const isStaff = isAuthenticated && (user?.role === 'admin' || user?.role === 'palace_owner' || user?.role === 'hotel_owner');

  const [ticket, setTicket] = useState<CheckinData | null>(null);
  const [loading, setLoading] = useState(true);
  const [admitting, setAdmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!ticketNumber) return;
    fetchTicket();
  }, [ticketNumber]);

  async function fetchTicket() {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await ticketsApi.getCheckinInfo(ticketNumber);
      setTicket(res.data);
    } catch (e: any) {
      const detail = e?.response?.data?.detail;
      setErrorMsg(typeof detail === 'string' ? detail : 'Invalid Ticket / Not Found');
    } finally {
      setLoading(false);
    }
  }

  async function handleAdmit() {
    if (!ticketNumber || admitting) return;
    setAdmitting(true);
    try {
      const res = await ticketsApi.admitCheckin(ticketNumber);
      setSuccessMsg(res.data.message || 'Attendee Admitted!');
      setTicket((prev) => (prev ? { ...prev, status: 'used', used_at: res.data.admitted_at } : null));
    } catch (e: any) {
      const detail = e?.response?.data?.detail;
      setErrorMsg(typeof detail === 'string' ? detail : 'Could not admit attendee');
    } finally {
      setAdmitting(false);
    }
  }

  const formattedDate = ticket?.event_date
    ? new Date(ticket.event_date).toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : null;

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl overflow-hidden border border-stone-200">
        {/* Header Bar */}
        <div className="bg-stone-900 text-white p-6 text-center">
          <p className="text-[11px] font-semibold tracking-[2px] uppercase text-amber-400">Gate Ticket Verification</p>
          <h1 className="font-serif text-xl mt-1 text-white font-light">
            {ticket?.event_title ?? 'Event Check-in'}
          </h1>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6">
          {loading ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-12 h-12 border-4 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-sm text-stone-500 font-medium">Verifying ticket in database…</p>
            </div>
          ) : errorMsg ? (
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center py-8 space-y-4">
              <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto text-3xl">
                ✕
              </div>
              <div>
                <h2 className="text-lg font-bold text-red-600">Verification Failed</h2>
                <p className="text-sm text-stone-500 mt-1">{errorMsg}</p>
              </div>
              <p className="text-xs font-mono text-stone-400 bg-stone-50 py-1.5 px-3 rounded-lg inline-block">
                #{ticketNumber}
              </p>
            </motion.div>
          ) : ticket ? (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              {/* Status Badge */}
              <div className="text-center">
                {ticket.status === 'active' && (
                  <span className="inline-flex items-center gap-1.5 bg-green-100 text-green-800 text-xs font-bold px-4 py-1.5 rounded-full border border-green-300">
                    <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                    VALID PASS — READY FOR ENTRY
                  </span>
                )}
                {ticket.status === 'used' && (
                  <span className="inline-flex items-center gap-1.5 bg-amber-100 text-amber-900 text-xs font-bold px-4 py-1.5 rounded-full border border-amber-300">
                    ⚠️ ALREADY CHECKED IN
                  </span>
                )}
                {ticket.status === 'cancelled' && (
                  <span className="inline-flex items-center gap-1.5 bg-red-100 text-red-800 text-xs font-bold px-4 py-1.5 rounded-full border border-red-300">
                    ✕ CANCELLED / REFUNDED
                  </span>
                )}
              </div>

              {/* Attendee Info Card */}
              <div className="bg-stone-50 rounded-2xl p-5 border border-stone-200 space-y-4 text-sm">
                <div>
                  <span className="text-[10px] uppercase font-bold text-stone-400 block tracking-wider">Attendee</span>
                  <p className="text-base font-bold text-stone-900">{ticket.attendee_name}</p>
                  <p className="text-xs text-stone-500">{ticket.attendee_email}</p>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-stone-200">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-stone-400 block tracking-wider">Pass Type</span>
                    <p className="font-semibold text-stone-800">{ticket.category_name}</p>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-stone-400 block tracking-wider">Quantity</span>
                    <p className="font-semibold text-stone-800">{ticket.quantity} {ticket.quantity === 1 ? 'person' : 'people'}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-stone-200">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-stone-400 block tracking-wider">Venue</span>
                    <p className="font-medium text-stone-700">{ticket.venue}</p>
                  </div>
                  {formattedDate && (
                    <div>
                      <span className="text-[10px] uppercase font-bold text-stone-400 block tracking-wider">Date</span>
                      <p className="font-medium text-stone-700">{formattedDate}</p>
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-stone-200 flex justify-between items-center text-xs">
                  <span className="text-stone-400">Ticket #</span>
                  <span className="font-mono font-bold text-stone-700">{ticket.ticket_number}</span>
                </div>
              </div>

              {/* Admit Action / Result */}
              {successMsg && (
                <div className="bg-green-50 border border-green-200 text-green-800 rounded-2xl p-4 text-center font-semibold text-sm">
                  🎉 {successMsg}
                </div>
              )}

              {ticket.status === 'active' && (
                isStaff ? (
                  <button
                    onClick={handleAdmit}
                    disabled={admitting}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-4 rounded-2xl shadow-lg hover:shadow-xl transition-all text-base disabled:opacity-50 cursor-pointer"
                  >
                    {admitting ? 'Checking in…' : '✓ Admit Attendee Now'}
                  </button>
                ) : (
                  <div className="bg-stone-50 border border-stone-200 rounded-2xl p-5 text-center space-y-3">
                    <span className="text-2xl block">🔒</span>
                    <h3 className="text-sm font-bold text-stone-800">Staff Authentication Required</h3>
                    <p className="text-xs text-stone-500 max-w-xs mx-auto leading-relaxed">
                      Only authorized event ushers and organizers can admit attendees into the venue.
                    </p>
                    <Link
                      href={`/login?redirect=/tickets/checkin/${ticketNumber}`}
                      className="inline-block bg-stone-900 text-amber-400 font-semibold px-5 py-2.5 rounded-xl text-xs hover:bg-black transition-all shadow-sm"
                    >
                      Staff Log In to Admit →
                    </Link>
                  </div>
                )
              )}

              <div className="text-center pt-2">
                <Link
                  href={`/tickets/pass/${ticket.ticket_number}`}
                  className="text-xs text-stone-500 hover:text-stone-800 underline transition-colors"
                >
                  View Public Digital Pass & Receipt →
                </Link>
              </div>

              {ticket.status === 'used' && ticket.used_at && (
                <p className="text-center text-xs text-stone-400">
                  Admitted at {new Date(ticket.used_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>
              )}
            </motion.div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
