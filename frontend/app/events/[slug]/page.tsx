'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { eventsApi, ticketsApi } from '@/lib/api';
import { useAuthStore } from '@/lib/stores';
import type { Event, TicketCategory } from '@/types';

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
    <div className="flex gap-3 text-center">
      {[['d', left.d], ['h', left.h], ['m', left.m], ['s', left.s]].map(([label, val]) => (
        <div key={label as string} className="bg-stone-900 text-amber-400 rounded-xl px-3 py-2 min-w-[52px]">
          <p className="font-serif text-2xl font-light leading-none">{String(val).padStart(2, '0')}</p>
          <p className="text-[10px] uppercase tracking-wide opacity-60 mt-0.5">{label}</p>
        </div>
      ))}
    </div>
  );
}

export default function EventDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const router   = useRouter();
  const { isAuthenticated } = useAuthStore();

  const [event,     setEvent]    = useState<Event | null>(null);
  const [loading,   setLoading]  = useState(true);
  const [selCat,    setSelCat]   = useState<TicketCategory | null>(null);
  const [qty,       setQty]      = useState(1);
  const [name,      setName]     = useState('');
  const [email,     setEmail]    = useState('');
  const [buying,    setBuying]   = useState(false);
  const [ticket,    setTicket]   = useState<any>(null);

  useEffect(() => {
    eventsApi.get(slug)
      .then((r) => { setEvent(r.data); })
      .catch(() => toast.error('Event not found'))
      .finally(() => setLoading(false));
  }, [slug]);

  async function handleBuy() {
    if (!isAuthenticated) { router.push('/login'); return; }
    if (!selCat) return toast.error('Select a ticket type');
    if (!name.trim() || !email.trim()) return toast.error('Fill in attendee name and email');
    
    const eventId = event?.id || (event as any)?._id;
    if (!eventId) return toast.error('Event details not loaded yet. Please refresh.');

    setBuying(true);
    try {
      const r = await ticketsApi.purchase({
        event_id: eventId,
        category_name: selCat.name,
        quantity: qty,
        attendee_name: name.trim(),
        attendee_email: email.trim(),
      });
      const ticketData = r.data;
      const ticketId = ticketData.id || ticketData._id;

      if (ticketData.total_price > 0) {
        toast.success('Ticket reserved! Proceeding to payment…');
        router.push(`/checkout?booking_id=${ticketId}&amount=${ticketData.total_price}&type=ticket`);
      } else {
        setTicket(ticketData);
        toast.success('🎟 Ticket booked! QR code ready below');
      }
    } catch (e: any) {
      const detail = e?.response?.data?.detail;
      const msg = typeof detail === 'string' ? detail : (Array.isArray(detail) ? detail[0]?.msg : 'Purchase failed');
      toast.error(typeof msg === 'string' ? msg : 'Purchase failed');
    } finally { setBuying(false); }
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center"><div className="animate-pulse text-4xl">🎟</div></div>;
  if (!event)  return <div className="text-center py-20">Event not found</div>;

  const dt       = new Date(event.start_datetime);
  const minPrice = event.ticket_categories && event.ticket_categories.length > 0 
    ? Math.min(...event.ticket_categories.map((c) => c.price))
    : 0;
  const isUpcoming = new Date(event.start_datetime) > new Date();

  return (
    <div className="pt-[60px]">
      {/* Cover */}
      <div className="bg-stone-900 h-80 relative overflow-hidden">
        {event.cover_image
          ? <img src={event.cover_image} alt={event.title} className="w-full h-full object-cover opacity-60" />
          : <div className="h-full flex items-center justify-center text-8xl">🎟</div>
        }
        <div className="absolute inset-0 bg-gradient-to-t from-stone-900/80 to-transparent" />
        <div className="absolute bottom-8 left-8 right-8">
          <span className="bg-amber-400/20 text-amber-400 border border-amber-400/30 text-xs font-semibold px-3 py-1 rounded-full mb-3 inline-block">{event.category}</span>
          <h1 className="font-serif text-4xl font-light text-white">{event.title}</h1>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-3 gap-10">
        {/* Left */}
        <div className="lg:col-span-2 space-y-8">
          {/* Meta */}
          <div className="flex flex-wrap gap-6 text-sm text-stone-600">
            <span className="flex items-center gap-2">📅 {dt.toLocaleDateString('en', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
            <span className="flex items-center gap-2">🕐 {dt.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' })}</span>
            <span className="flex items-center gap-2">📍 {event.venue}</span>
          </div>

          {/* Countdown */}
          {isUpcoming && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-stone-400 mb-3">Event starts in</p>
              <Countdown target={event.start_datetime} />
            </div>
          )}

          {/* Description */}
          <div>
            <h2 className="font-semibold text-base mb-3">About this event</h2>
            <p className="text-stone-600 leading-relaxed text-sm">{event.description}</p>
          </div>

          {/* Community Voting Link */}
          {(event as any).voting_campaign && (
            <div className="bg-amber-50 border border-amber-200/80 rounded-2xl p-5 flex items-center justify-between flex-wrap gap-4 shadow-sm">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-lg">🏆</span>
                  <p className="font-semibold text-stone-900 text-sm">Community Voting is Live!</p>
                </div>
                <p className="text-stone-500 text-xs">{(event as any).voting_campaign.title} is accepting votes for event contestants.</p>
              </div>
              <Link
                href={`/voting/${(event as any).voting_campaign.slug}`}
                className="bg-stone-900 text-amber-400 hover:bg-amber-400 hover:text-stone-900 font-semibold px-4 py-2 rounded-xl text-xs transition-colors border border-amber-400/20 shrink-0"
              >
                Vote for Contestants →
              </Link>
            </div>
          )}

          {/* Tags */}
          {event.tags?.length > 0 && (
            <div className="flex gap-2 flex-wrap">
              {event.tags.map((t) => (
                <span key={t} className="bg-stone-100 text-stone-500 text-xs px-3 py-1 rounded-full">#{t}</span>
              ))}
            </div>
          )}

          {/* Ticket result */}
          {ticket && (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
              className="bg-stone-900 rounded-3xl p-6 text-white text-center">
              <p className="text-amber-400 font-semibold text-lg mb-1">🎉 Booking Confirmed!</p>
              <p className="text-white/60 text-sm mb-4">Ticket #{ticket.ticket_number}</p>
              {ticket.qr_code && (
                <img src={ticket.qr_code} alt="QR Code" className="w-40 h-40 mx-auto rounded-xl bg-white p-2" />
              )}
              <p className="text-white/40 text-xs mt-4">Present this QR code at the event entrance</p>
            </motion.div>
          )}
        </div>

        {/* Right: ticket widget */}
        <div className="lg:col-span-1">
          <div className="bg-white border border-stone-200 rounded-3xl p-6 sticky top-20 shadow-card">
            <p className="font-serif text-xl mb-1">Get tickets</p>
            {minPrice > 0 ? (
              <p className="text-xs text-stone-400 mb-5">From Rs. {minPrice}</p>
            ) : (
              <p className="text-xs text-stone-400 mb-5">No tickets available yet</p>
            )}

            {/* Category selector */}
            <div className="space-y-2 mb-4">
              {event.ticket_categories.map((cat) => (
                <div key={cat.name} onClick={() => cat.available_quantity > 0 && setSelCat(cat)}
                  className={`border rounded-xl p-3.5 cursor-pointer transition-all ${
                    selCat?.name === cat.name
                      ? 'border-amber-400 bg-amber-50'
                      : cat.available_quantity === 0
                      ? 'border-stone-100 opacity-40 cursor-not-allowed'
                      : 'border-stone-200 hover:border-stone-300'
                  }`}>
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="font-medium text-sm">{cat.name}</p>
                      <p className="text-xs text-stone-400">{cat.available_quantity} left</p>
                    </div>
                    <p className="font-semibold">Rs. {cat.price}</p>
                  </div>
                  {cat.description && <p className="text-xs text-stone-400 mt-1">{cat.description}</p>}
                </div>
              ))}
            </div>

            {selCat && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3 mb-4">
                {/* Qty */}
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Quantity</label>
                  <div className="flex items-center gap-3 border border-stone-200 rounded-xl p-2.5 w-fit">
                    <button onClick={() => setQty(q => Math.max(1, q - 1))} className="w-7 h-7 rounded-lg bg-stone-100 font-bold text-sm hover:bg-stone-200">−</button>
                    <span className="font-semibold w-6 text-center text-sm">{qty}</span>
                    <button onClick={() => setQty(q => Math.min(selCat.available_quantity, q + 1))} className="w-7 h-7 rounded-lg bg-stone-100 font-bold text-sm hover:bg-stone-200">+</button>
                  </div>
                </div>
                {/* Attendee */}
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Your name</label>
                  <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name"
                    className="w-full border border-stone-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-amber-400 transition" />
                </div>
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Email</label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Ticket sent here"
                    className="w-full border border-stone-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-amber-400 transition" />
                </div>
                {/* Summary */}
                <div className="bg-stone-50 rounded-xl p-3.5 text-sm">
                  <div className="flex justify-between text-stone-500"><span>Rs. {selCat.price} × {qty}</span><span>Rs. {selCat.price * qty}</span></div>
                </div>
              </motion.div>
            )}

            <button onClick={handleBuy} disabled={buying || !selCat || !isUpcoming}
              className="w-full bg-stone-900 text-amber-400 font-semibold py-3.5 rounded-xl border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all disabled:opacity-40 disabled:cursor-not-allowed">
              {buying ? 'Processing…' : !isUpcoming ? 'Event has ended' : selCat ? `Buy for Rs. ${selCat.price * qty}` : 'Select ticket type'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
