'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { eventsApi, ticketsApi } from '@/lib/api';
import { useAuthStore } from '@/lib/stores';
import type { Event, TicketCategory } from '@/types';
import { QRCodeSVG } from 'qrcode.react';

function Countdown({ target }: { target: string }) {
  const [left, setLeft] = useState({ d: 0, h: 0, m: 0, s: 0 });
  useEffect(() => {
    const tick = () => {
      const diff = new Date(target).getTime() - Date.now();
      if (diff <= 0) return;
      setLeft({
        d: Math.floor(diff / 86400000),
        h: Math.floor((diff % 86400000) / 3600000),
        m: Math.floor((diff % 3600000) / 60000),
        s: Math.floor((diff % 60000) / 1000),
      });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [target]);

  return (
    <div className="flex gap-2 sm:gap-3 text-center">
      {[
        ['Days', left.d],
        ['Hours', left.h],
        ['Minutes', left.m],
        ['Seconds', left.s],
      ].map(([label, val]) => (
        <div
          key={label as string}
          className="bg-[#0E0F12] border border-white/10 text-white rounded-[2px] px-3 py-2.5 min-w-[58px]"
        >
          <p className="font-serif text-2xl sm:text-3xl font-light text-[#C5A059] leading-none">
            {String(val).padStart(2, '0')}
          </p>
          <p className="text-[9px] uppercase tracking-[0.16em] text-white/50 mt-1 font-light">
            {label}
          </p>
        </div>
      ))}
    </div>
  );
}

export default function EventDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();

  const [event, setEvent] = useState<Event | null>(null);
  const [loading, setLoading] = useState(true);
  const [selCat, setSelCat] = useState<TicketCategory | null>(null);
  const [qty, setQty] = useState(1);
  const [name, setName] = useState(
    user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() : ''
  );
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [buying, setBuying] = useState(false);
  const [ticket, setTicket] = useState<any>(null);

  useEffect(() => {
    if (user) {
      if (!name) {
        const fullName = `${user.first_name || ''} ${user.last_name || ''}`.trim();
        if (fullName) setName(fullName);
      }
      if (!email && user.email) setEmail(user.email);
      if (!phone && user.phone) setPhone(user.phone);
    }
  }, [user]);

  useEffect(() => {
    eventsApi
      .get(slug)
      .then((r) => {
        setEvent(r.data);
        if (r.data.ticket_categories?.length > 0) {
          const firstAvail = r.data.ticket_categories.find(
            (c: TicketCategory) => (c.available_quantity ?? 0) > 0
          ) || r.data.ticket_categories[0];
          setSelCat(firstAvail);
        }
      })
      .catch(() => toast.error('Event programme not found'))
      .finally(() => setLoading(false));
  }, [slug]);

  async function handleBuy() {
    if (!selCat) return toast.error('Please select an admission category');
    if ((selCat.available_quantity ?? 0) < qty) {
      return toast.error(`Only ${selCat.available_quantity ?? 0} tickets remaining in this tier`);
    }
    if (!name.trim() || !email.trim() || !phone.trim()) {
      return toast.error('Please provide attendee full name, email address, and mobile number');
    }

    const eventId = event?.id || (event as any)?._id;
    if (!eventId) return toast.error('Event details not loaded. Please refresh.');

    setBuying(true);
    try {
      const r = await ticketsApi.purchase({
        event_id: eventId,
        category_name: selCat.name,
        quantity: qty,
        attendee_name: name.trim(),
        attendee_email: email.trim(),
        attendee_phone: phone.trim(),
      });
      const ticketData = r.data;
      const ticketId = ticketData.id || ticketData._id;

      if (ticketData.total_price > 0) {
        toast.success('Pass reserved. Transferring to checkout…');
        router.push(`/checkout?booking_id=${ticketId}&amount=${ticketData.total_price}&type=ticket`);
      } else {
        setTicket(ticketData);
        toast.success('Digital pass issued! Loading your pass…');
        router.push(`/tickets/pass/${ticketData.ticket_number || ticketId}`);
      }
    } catch (e: any) {
      const detail = e?.response?.data?.detail;
      const msg = typeof detail === 'string' ? detail : (Array.isArray(detail) ? detail[0]?.msg : 'Purchase failed');
      toast.error(typeof msg === 'string' ? msg : 'Purchase failed');
    } finally {
      setBuying(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF8F5]">
        <div className="animate-pulse text-stone-400 font-serif text-2xl">
          Opening Event Programme…
        </div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAF8F5] text-center px-6">
        <h1 className="font-serif text-3xl font-light mb-4">Event Programme Not Found</h1>
        <Link href="/events" className="btn-resort-outline">
          Return to Events
        </Link>
      </div>
    );
  }

  const dt = new Date(event.start_datetime);
  const isUpcoming = new Date(event.start_datetime) > new Date();

  return (
    <div className="pt-24 min-h-screen bg-[#FAF8F5]">
      {/* ── Cinematic Media Cover ───────────────────────────────────────── */}
      <div className="bg-[#0E0F12] relative">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 pt-8 pb-6">
          <div className="relative aspect-[16/8] sm:aspect-[16/7] w-full overflow-hidden rounded-[2px] bg-stone-900 border border-white/10">
            {event.cover_image ? (
              <img
                src={event.cover_image}
                alt={event.title}
                className="w-full h-full object-cover opacity-80"
              />
            ) : (
              <div className="h-full flex items-center justify-center text-7xl text-white/30">
                🎟
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/30 pointer-events-none" />

            <div className="absolute top-6 left-6 z-20">
              <span className="bg-[#8A1F2D] text-white text-[9px] uppercase tracking-[0.2em] font-semibold px-3 py-1 rounded-[1px]">
                {event.category}
              </span>
            </div>

            <div className="absolute bottom-6 left-6 right-6 z-20 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-white">
              <div className="max-w-2xl">
                <h1 className="font-serif text-3xl sm:text-5xl font-light text-white leading-tight mb-2">
                  {event.title}
                </h1>
                <p className="text-white/80 text-xs sm:text-sm font-light flex flex-wrap items-center gap-4">
                  <span>📅 {dt.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</span>
                  <span>🕐 {dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
                  <span>📍 {event.venue}</span>
                </p>
              </div>

              {isUpcoming && (
                <a
                  href="#admission-desk"
                  className="btn-resort-primary py-2.5 px-5 text-xs text-center shrink-0 w-fit"
                >
                  🎟️ Get Tickets / Passes ↓
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Detail Grid & Ticket Reservation ────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-6 sm:px-8 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-12">
        {/* Left 8 Cols: Overview, Countdown, Details */}
        <div className="lg:col-span-8 space-y-10">
          {/* Countdown timer */}
          {isUpcoming && (
            <div className="bg-white border border-[#E6E1D8] p-6 sm:p-8 rounded-[2px] flex flex-col sm:flex-row items-center justify-between gap-6">
              <div>
                <span className="editorial-pretitle">Event Countdown</span>
                <p className="font-serif text-xl sm:text-2xl font-light text-[#181716]">
                  Celebration Commences In
                </p>
              </div>
              <Countdown target={event.start_datetime} />
            </div>
          )}

          {/* Description Section */}
          <div className="bg-white border border-[#E6E1D8] p-8 sm:p-10 rounded-[2px]">
            <span className="editorial-pretitle">The Celebration Programme</span>
            <h2 className="font-serif text-2xl sm:text-3xl font-light text-[#181716] mb-4">
              About This Experience
            </h2>
            <p className="text-stone-600 text-sm sm:text-base font-light leading-relaxed whitespace-pre-line">
              {event.description}
            </p>

            {/* Venue & Organizer Details */}
            <div className="mt-8 pt-6 border-t border-[#F0ECE4] grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs text-stone-600 font-light">
              <div>
                <span className="text-[10px] uppercase tracking-[0.16em] font-semibold text-[#A07840] block mb-1">
                  Venue &amp; Location
                </span>
                <p className="font-medium text-stone-900">{event.venue}</p>
                <p className="text-stone-500 mt-0.5">Kathmandu &amp; Surrounding Estates, Nepal</p>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-[0.16em] font-semibold text-[#A07840] block mb-1">
                  Organizing Host
                </span>
                <p className="font-medium text-stone-900">{event.organizer || 'Krazy Nepal Arts Committee'}</p>
                <p className="text-stone-500 mt-0.5">Official Cultural Partner</p>
              </div>
            </div>
          </div>

          {/* Issued Ticket Display (if complimentary purchased) */}
          {ticket && (
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white border-2 border-[#C5A059] p-8 rounded-[2px] shadow-editorial"
            >
              <span className="text-[10px] uppercase tracking-[0.25em] font-semibold text-[#8A1F2D] block mb-1">
                Official Admission Pass
              </span>
              <h3 className="font-serif text-2xl font-light text-[#181716] mb-4">
                Your Digital Guest Pass
              </h3>
              <div className="flex flex-col sm:flex-row items-center gap-8 bg-[#FAF8F5] p-6 border border-[#E6E1D8]">
                <div className="bg-white p-3 border border-stone-200">
                  <QRCodeSVG value={ticket.ticket_number} size={140} />
                </div>
                <div className="space-y-1.5 text-xs text-stone-600 font-light text-center sm:text-left">
                  <p className="font-serif text-lg font-medium text-[#181716]">{event.title}</p>
                  <p>Pass Holder: <strong className="font-medium">{ticket.attendee_name}</strong></p>
                  <p>Category: <span className="uppercase font-semibold text-[#8A1F2D]">{ticket.category_name}</span></p>
                  <p className="font-mono text-[11px] text-stone-400">Pass #{ticket.ticket_number}</p>
                  <p className="text-stone-400 pt-2 text-[10px]">Present this QR pass upon arrival at guest reception.</p>
                </div>
              </div>
            </motion.div>
          )}
        </div>

        {/* Right 4 Cols: Admission Pass Reservation Console */}
        <div className="lg:col-span-4" id="admission-desk">
          <div className="bg-white border border-[#E6E1D8] p-6 sm:p-8 rounded-[2px] sticky top-28 shadow-editorial">
            <div className="border-b border-[#F0ECE4] pb-4 mb-6">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-[0.25em] font-medium text-[#A07840] block mb-1">
                  Admission Desk
                </span>
                {(() => {
                  const totalAvail = event.ticket_categories?.reduce((s, c) => s + (c.available_quantity || 0), 0) || 0;
                  return totalAvail > 0 ? (
                    <span className="text-[9px] uppercase tracking-wider font-semibold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded border border-emerald-200">
                      ● Passes Available
                    </span>
                  ) : (
                    <span className="text-[9px] uppercase tracking-wider font-semibold bg-red-50 text-red-700 px-2 py-0.5 rounded border border-red-200">
                      ✕ Sold Out
                    </span>
                  );
                })()}
              </div>
              <h3 className="font-serif text-2xl font-light text-[#181716]">
                Reserve Admission
              </h3>
            </div>

            {!isUpcoming && (
              <div className="mb-6 p-4 bg-amber-50 border border-amber-200 text-amber-900 rounded-[2px] text-xs">
                <p className="font-medium">Event Has Concluded</p>
                <p className="text-[11px] text-amber-700 mt-0.5">Online admission pass sales are closed for this programme.</p>
              </div>
            )}

            {/* Category selection */}
            <div className="space-y-4 mb-6">
              <label className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#726D64] block">
                Admission Tier
              </label>
              <div className="space-y-2">
                {event.ticket_categories && event.ticket_categories.length > 0 ? (
                  event.ticket_categories.map((cat) => {
                    const isSelected = selCat?.name === cat.name;
                    const isSoldOut = (cat.available_quantity ?? 0) <= 0;
                    return (
                      <div
                        key={cat.name}
                        onClick={() => {
                          if (!isSoldOut) setSelCat(cat);
                        }}
                        className={`p-3.5 border rounded-[2px] transition-all ${
                          isSoldOut
                            ? 'border-stone-200 bg-stone-50/70 opacity-60 cursor-not-allowed'
                            : isSelected
                            ? 'border-[#8A1F2D] bg-[#FAF8F5] cursor-pointer'
                            : 'border-[#E6E1D8] hover:border-stone-400 cursor-pointer'
                        }`}
                      >
                        <div className="flex justify-between items-center">
                          <span className={`font-medium text-xs ${isSoldOut ? 'text-stone-400 line-through' : 'text-[#181716]'}`}>
                            {cat.name}
                          </span>
                          <span className="font-serif font-semibold text-sm text-[#181716]">
                            {cat.price > 0 ? `Rs. ${cat.price.toLocaleString()}` : 'Free'}
                          </span>
                        </div>
                        <div className="flex justify-between items-center mt-1">
                          <p className="text-[11px] text-stone-400 font-light">
                            {cat.description || (cat.price === 0 ? 'General entry pass' : 'Official admission')}
                          </p>
                          {isSoldOut ? (
                            <span className="text-[9px] uppercase font-bold text-red-600 bg-red-100/80 px-1.5 py-0.5 rounded">
                              Sold Out
                            </span>
                          ) : (
                            <span className="text-[10px] font-medium text-[#A07840]">
                              {cat.available_quantity} remaining
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-xs text-stone-400 italic">No ticket categories scheduled for this event yet.</p>
                )}
              </div>

              {/* Quantity */}
              {selCat && (selCat.available_quantity ?? 0) > 0 && (
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#726D64] block mb-1.5">
                    Number of Passes
                  </label>
                  <select
                    value={qty}
                    onChange={(e) => setQty(Number(e.target.value))}
                    className="w-full border border-[#E6E1D8] rounded-[2px] px-3.5 py-2.5 text-xs text-[#181716] outline-none focus:border-[#C5A059] bg-[#FAF8F5]/50 cursor-pointer"
                  >
                    {Array.from(
                      { length: Math.min(10, Math.max(1, selCat.available_quantity ?? 1)) },
                      (_, i) => i + 1
                    ).map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? 'Pass' : 'Passes'}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Attendee Info */}
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#726D64] block mb-1.5">
                  Primary Guest Name
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full name as on ID"
                  className="w-full border border-[#E6E1D8] rounded-[2px] px-3.5 py-2.5 text-xs text-[#181716] outline-none focus:border-[#C5A059] bg-[#FAF8F5]/50"
                />
              </div>

              <div>
                <label className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#726D64] block mb-1.5">
                  Guest Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="For digital pass delivery"
                  className="w-full border border-[#E6E1D8] rounded-[2px] px-3.5 py-2.5 text-xs text-[#181716] outline-none focus:border-[#C5A059] bg-[#FAF8F5]/50"
                />
              </div>

              <div>
                <label className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#726D64] block mb-1.5">
                  Mobile / Phone Number
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="98XXXXXXXX (for SMS & gate verification)"
                  className="w-full border border-[#E6E1D8] rounded-[2px] px-3.5 py-2.5 text-xs text-[#181716] outline-none focus:border-[#C5A059] bg-[#FAF8F5]/50"
                />
              </div>
            </div>

            {/* Total calculation */}
            {selCat && (
              <div className="bg-[#FAF8F5] border border-[#E6E1D8] p-4 rounded-[2px] text-xs mb-6 space-y-1.5">
                <div className="flex justify-between text-stone-500">
                  <span>{selCat.name} × {qty}</span>
                  <span>Rs. {(selCat.price * qty).toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-baseline font-semibold pt-2 border-t border-[#E6E1D8] text-[#181716]">
                  <span className="uppercase tracking-wider text-[10px]">Total Admission</span>
                  <span className="font-serif text-base text-[#8A1F2D]">
                    Rs. {(selCat.price * qty).toLocaleString()}
                  </span>
                </div>
              </div>
            )}

            {/* Reserve CTA */}
            {(() => {
              const isCatSoldOut = !selCat || (selCat.available_quantity ?? 0) <= 0;
              const isDisabled = buying || !isUpcoming || isCatSoldOut;
              const buttonText = buying
                ? 'Securing Passes…'
                : !isUpcoming
                ? 'Event Concluded (Sales Closed)'
                : isCatSoldOut
                ? 'Selected Tier Sold Out'
                : 'Reserve Admission Passes →';

              return (
                <button
                  onClick={handleBuy}
                  disabled={isDisabled}
                  className="w-full btn-resort-primary py-3.5 text-xs text-center disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {buttonText}
                </button>
              );
            })()}

            <p className="text-[10px] text-stone-400 text-center uppercase tracking-widest mt-4 font-light">
              QR Digital pass issued instantly
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
