'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import { toast } from 'sonner';
import { ticketsApi } from '@/lib/api';

interface TicketPassData {
  id?: string;
  _id?: string;
  ticket_number: string;
  event_id: string;
  event_title?: string;
  event_date?: string;
  venue?: string;
  address?: any;
  category_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  status: 'pending_payment' | 'active' | 'used' | 'cancelled';
  attendee_name: string;
  attendee_email: string;
  attendee_phone?: string;
  used_at?: string;
  created_at: string;
}

export default function DigitalTicketPassPage() {
  const { ticketId } = useParams<{ ticketId: string }>();
  const router = useRouter();

  const [ticket, setTicket] = useState<TicketPassData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!ticketId) return;

    ticketsApi
      .getPass(ticketId)
      .then((res) => {
        setTicket(res.data);
      })
      .catch((err) => {
        const detail = err?.response?.data?.detail;
        setErrorMsg(typeof detail === 'string' ? detail : 'Pass not found or expired');
      })
      .finally(() => setLoading(false));
  }, [ticketId]);

  function handlePrint() {
    window.print();
  }

  function handleShare() {
    const url = window.location.href;
    if (navigator.share) {
      navigator
        .share({
          title: `Admission Pass: ${ticket?.event_title || 'Event'}`,
          text: `My admission pass #${ticket?.ticket_number} for ${ticket?.event_title}`,
          url,
        })
        .catch(() => {});
    } else {
      navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success('Pass link copied to clipboard!');
      setTimeout(() => setCopied(false), 2500);
    }
  }

  function handleAddToCalendar() {
    if (!ticket) return;
    const title = encodeURIComponent(ticket.event_title || 'Event Admission');
    const details = encodeURIComponent(
      `Admission Pass #${ticket.ticket_number}\nCategory: ${ticket.category_name} (${ticket.quantity} Passes)\nAttendee: ${ticket.attendee_name}`
    );
    const location = encodeURIComponent(ticket.venue || 'Event Venue');

    let startTime = '';
    let endTime = '';
    if (ticket.event_date) {
      try {
        const d = new Date(ticket.event_date);
        startTime = d.toISOString().replace(/-|:|\.\d\d\d/g, '');
        const dEnd = new Date(d.getTime() + 4 * 60 * 60 * 1000); // +4 hours
        endTime = dEnd.toISOString().replace(/-|:|\.\d\d\d/g, '');
      } catch {
        // fallback
      }
    }

    const gcalUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&details=${details}&location=${location}${
      startTime && endTime ? `&dates=${startTime}/${endTime}` : ''
    }`;

    window.open(gcalUrl, '_blank');
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 border-3 border-[#8A1F2D] border-t-transparent rounded-full animate-spin mb-4" />
        <h2 className="font-serif text-2xl font-light text-[#181716]">Loading Digital Pass…</h2>
        <p className="text-xs text-stone-500 mt-1">Retrieving verified admission credentials</p>
      </div>
    );
  }

  if (errorMsg || !ticket) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md w-full bg-white border border-[#E6E1D8] p-8 rounded-[2px] shadow-sm">
          <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-4 text-xl">
            ✕
          </div>
          <h2 className="font-serif text-2xl font-light text-[#181716] mb-2">Pass Not Found</h2>
          <p className="text-xs text-stone-500 mb-6">{errorMsg || 'Unable to load admission pass.'}</p>
          <div className="space-y-3">
            <Link href="/events" className="btn-resort-primary block w-full py-3 text-xs text-center">
              Explore Events
            </Link>
            <Link href="/" className="btn-resort-outline block w-full py-3 text-xs text-center">
              Return Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isConfirmed = ticket.status === 'active';
  const isPending = ticket.status === 'pending_payment';
  const isUsed = ticket.status === 'used';
  const isCancelled = ticket.status === 'cancelled';

  return (
    <div className="min-h-screen bg-[#F4F1EA] pt-24 pb-16 px-4 sm:px-6">
      <div className="max-w-2xl mx-auto">
        {/* Top Controls (Hidden on Print) */}
        <div className="print:hidden flex flex-wrap items-center justify-between gap-3 mb-6">
          <Link
            href="/events"
            className="text-xs text-stone-600 hover:text-[#181716] inline-flex items-center gap-1.5 transition-colors font-light"
          >
            ← Back to Events
          </Link>

          <div className="flex items-center gap-2">
            <button
              onClick={handleShare}
              className="px-3.5 py-2 text-xs border border-[#E6E1D8] bg-white rounded-[2px] hover:bg-stone-50 transition-colors text-stone-700 flex items-center gap-1.5 shadow-xs"
            >
              <span>{copied ? '✓ Copied' : '🔗 Share'}</span>
            </button>
            <button
              onClick={handleAddToCalendar}
              className="px-3.5 py-2 text-xs border border-[#E6E1D8] bg-white rounded-[2px] hover:bg-stone-50 transition-colors text-stone-700 flex items-center gap-1.5 shadow-xs"
            >
              <span>📅 Calendar</span>
            </button>
            <button
              onClick={handlePrint}
              className="px-4 py-2 text-xs bg-[#181716] text-[#C5A059] rounded-[2px] hover:bg-black transition-colors flex items-center gap-1.5 font-medium shadow-xs"
            >
              <span>🖨️ Print / Save PDF</span>
            </button>
          </div>
        </div>

        {/* Email Dispatched Alert (Hidden on Print) */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="print:hidden bg-amber-50/80 border border-amber-200/80 rounded-[2px] p-4 mb-6 flex items-start gap-3 shadow-xs"
        >
          <span className="text-xl shrink-0 mt-0.5">✉️</span>
          <div className="text-xs text-amber-950 font-light leading-relaxed">
            <strong className="font-semibold block text-amber-900">Email Confirmation Dispatched</strong>
            A copy of this digital pass and QR receipt has also been dispatched to{' '}
            <span className="font-mono font-medium">{ticket.attendee_email}</span>.
          </div>
        </motion.div>

        {/* The Digital Pass Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white border border-[#E6E1D8] rounded-[3px] shadow-editorial overflow-hidden print:border-stone-800 print:shadow-none"
        >
          {/* Header Banner */}
          <div className="bg-[#181716] text-white p-6 sm:p-8 text-center relative overflow-hidden">
            <div className="absolute inset-0 bg-radial-gradient opacity-10 pointer-events-none" />
            <span className="text-[10px] uppercase tracking-[0.3em] text-[#C5A059] block mb-2 font-medium">
              Official Digital Admission Pass
            </span>
            <h1 className="font-serif text-2xl sm:text-3xl font-light text-[#FAF8F5] mb-2 tracking-wide">
              {ticket.event_title || 'Special Event'}
            </h1>
            <p className="text-xs text-stone-400 font-light max-w-md mx-auto">
              {ticket.venue || 'Main Venue'}
              {ticket.event_date && ` · ${new Date(ticket.event_date).toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}`}
            </p>

            {/* Status Ribbon */}
            <div className="mt-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider">
              {isConfirmed && (
                <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 px-3 py-1 rounded-full">
                  ✓ Valid & Confirmed
                </span>
              )}
              {isPending && (
                <span className="bg-amber-500/20 text-amber-300 border border-amber-400/40 px-3 py-1 rounded-full">
                  ⏳ Payment Pending
                </span>
              )}
              {isUsed && (
                <span className="bg-stone-500/20 text-stone-300 border border-stone-400/40 px-3 py-1 rounded-full">
                  ✓ Admitted at Door
                </span>
              )}
              {isCancelled && (
                <span className="bg-rose-500/20 text-rose-300 border border-rose-400/40 px-3 py-1 rounded-full">
                  ✕ Cancelled / Refunded
                </span>
              )}
            </div>
          </div>

          {/* Ticket Body: QR Code & Key Metadata */}
          <div className="p-6 sm:p-8">
            <div className="flex flex-col md:flex-row items-center gap-8 pb-8 border-b border-[#F0ECE4]">
              {/* QR Code Presentation */}
              <div className="flex flex-col items-center shrink-0">
                <div className="bg-white p-3.5 border-2 border-stone-900 rounded-[2px] shadow-sm">
                  <QRCodeSVG
                    value={ticket.ticket_number}
                    size={170}
                    level="H"
                    includeMargin={false}
                  />
                </div>
                <p className="font-mono text-xs font-semibold text-stone-900 mt-2 tracking-wider">
                  #{ticket.ticket_number}
                </p>
                <span className="text-[10px] uppercase tracking-widest text-stone-400 mt-0.5">
                  Scan at Gate
                </span>
              </div>

              {/* Attendee Details Grid */}
              <div className="w-full grid grid-cols-2 gap-4 text-left">
                <div>
                  <span className="text-[9px] uppercase tracking-[0.18em] text-[#726D64] block mb-1">
                    Pass Holder
                  </span>
                  <p className="font-serif text-base font-medium text-[#181716] leading-snug">
                    {ticket.attendee_name}
                  </p>
                </div>

                <div>
                  <span className="text-[9px] uppercase tracking-[0.18em] text-[#726D64] block mb-1">
                    Admission Category
                  </span>
                  <p className="font-medium text-xs text-[#8A1F2D] uppercase tracking-wide">
                    {ticket.category_name}
                  </p>
                </div>

                <div>
                  <span className="text-[9px] uppercase tracking-[0.18em] text-[#726D64] block mb-1">
                    Pass Quantity
                  </span>
                  <p className="font-serif text-base font-semibold text-[#181716]">
                    {ticket.quantity} {ticket.quantity === 1 ? 'Admit' : 'Admits'}
                  </p>
                </div>

                <div>
                  <span className="text-[9px] uppercase tracking-[0.18em] text-[#726D64] block mb-1">
                    Total Amount
                  </span>
                  <p className="font-serif text-base font-semibold text-[#181716]">
                    {ticket.total_price > 0 ? `NPR ${ticket.total_price.toLocaleString()}` : 'Complimentary'}
                  </p>
                </div>

                <div className="col-span-2 pt-2 border-t border-[#F0ECE4]">
                  <span className="text-[9px] uppercase tracking-[0.18em] text-[#726D64] block mb-1">
                    Contact Credentials
                  </span>
                  <p className="text-xs text-stone-600 font-light font-mono truncate">
                    {ticket.attendee_email}
                    {ticket.attendee_phone && ` · ${ticket.attendee_phone}`}
                  </p>
                </div>
              </div>
            </div>

            {/* Verification & Door Notice */}
            <div className="pt-6 text-xs text-stone-500 font-light space-y-2">
              <div className="flex items-start gap-2.5">
                <span className="text-base leading-none">📱</span>
                <p>
                  <strong>Mobile Entry:</strong> Present this screen or a screenshot directly to the gate usher. No physical printout is strictly required.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-base leading-none">🛡️</span>
                <p>
                  <strong>Single Admission:</strong> Each QR code is uniquely encrypted and can only be scanned once for entry.
                </p>
              </div>
            </div>

            {/* Pending Payment CTA */}
            {isPending && (
              <div className="mt-6 pt-6 border-t border-amber-200">
                <Link
                  href={`/checkout?booking_id=${ticket.id || (ticket as any)._id}&amount=${ticket.total_price}&type=ticket`}
                  className="btn-resort-primary block w-full py-3 text-xs text-center"
                >
                  Complete Online Settlement (ConnectIPS) →
                </Link>
              </div>
            )}
          </div>

          {/* Ticket Footer Barcode simulation */}
          <div className="bg-[#FAF8F5] border-t border-[#E6E1D8] px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[10px] text-stone-400 font-mono">
            <span>ISSUED VIA TARAHARA UTSAV DISPATCH</span>
            <span>DATE: {new Date(ticket.created_at).toISOString().slice(0, 10)}</span>
          </div>
        </motion.div>

        {/* Gate Entry Tip */}
        <p className="text-center text-[11px] text-stone-500 font-light mt-6 print:hidden">
          💡 <strong>Tip for Venue Entry:</strong> Keep this tab bookmarked or take a screenshot so it opens instantly at the door even in poor mobile coverage.
        </p>
      </div>
    </div>
  );
}
