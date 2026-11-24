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
  const [shareUrl, setShareUrl] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setShareUrl(window.location.href);
    }
  }, []);

  async function handleCopyLink() {
    try {
      const url = shareUrl || (typeof window !== 'undefined' ? window.location.href : '');
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = url;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      toast.success('Event link copied to clipboard!');
    } catch {
      toast.error('Could not copy link automatically. Please copy the URL from your address bar.');
    }
  }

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
  const isUpcoming = !isNaN(dt.getTime()) ? dt > new Date() : false;
  const doorsOpenDate = new Date(dt.getTime() - 60 * 60 * 1000);
  const doorsOpenStr = !isNaN(doorsOpenDate.getTime())
    ? doorsOpenDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
    : '08:00 PM';
  const formattedDate = !isNaN(dt.getTime())
    ? dt.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
    : 'Date Announced Soon';
  const formattedTime = !isNaN(dt.getTime())
    ? dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
    : 'Time TBA';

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
                  <span>📅 {formattedDate}</span>
                  <span>🕐 {formattedTime}</span>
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

          {/* 1. Description Section */}
          <div className="bg-white border border-[#E6E1D8] p-8 sm:p-10 rounded-[2px]">
            <div className="mb-2">
              <span className="text-xs uppercase tracking-[0.2em] font-bold text-[#8A1F2D] block mb-1">
                Description
              </span>
              <span className="editorial-pretitle">The Celebration Programme</span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-light text-[#181716] mb-4">
              About This Experience
            </h2>
            <p className="text-stone-600 text-sm sm:text-base font-light leading-relaxed whitespace-pre-line">
              {event.description}
            </p>

            {/* Venue & Organizer Details with Doors Open Time */}
            <div className="mt-8 pt-6 border-t border-[#F0ECE4] grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs text-stone-600 font-light">
              <div>
                <span className="text-[10px] uppercase tracking-[0.16em] font-semibold text-[#A07840] block mb-1">
                  Venue &amp; Location
                </span>
                <p className="font-medium text-stone-900">{event.venue}</p>
                <p className="text-stone-500 mt-0.5">{event.address?.city ? `${event.address.city}, Nepal` : 'Kathmandu & Surrounding Estates, Nepal'}</p>
              </div>
              <div className="bg-[#FAF8F5] p-2.5 sm:p-3 rounded border border-red-200/60">
                <span className="text-[10px] uppercase tracking-[0.16em] font-bold text-[#8A1F2D] block mb-1 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse"></span>
                  Doors Open
                </span>
                <p className="font-medium text-stone-900 uppercase font-mono tracking-wide">{doorsOpenStr} Onwards</p>
                <p className="text-stone-500 text-[11px] mt-0.5">Early arrival advised for security check</p>
              </div>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-[10px] uppercase tracking-[0.16em] font-semibold text-[#A07840] block mb-1">
                    Organizing Host
                  </span>
                  <p className="font-medium text-stone-900 break-words">{event.organizer || 'Krazy Nepal Arts Committee'}</p>
                  <p className="text-stone-500 mt-0.5">Official Cultural Partner</p>
                </div>
                {event.organizer_logo ? (
                  <div className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 rounded-[2px] border border-[#E6E1D8] bg-white p-1 flex items-center justify-center overflow-hidden shadow-xs">
                    <img
                      src={event.organizer_logo}
                      alt={event.organizer || 'Organizer Logo'}
                      className="w-full h-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 rounded-[2px] border border-[#E6E1D8] bg-[#FAF8F5] p-1 flex flex-col items-center justify-center text-center shadow-xs">
                    <span className="text-[11px] font-bold text-stone-700 tracking-wider font-mono uppercase">
                      {event.organizer
                        ? event.organizer
                            .split(/\s+/)
                            .filter(Boolean)
                            .map((w: string) => w[0])
                            .join('')
                            .slice(0, 4)
                        : 'KNAC'}
                    </span>
                    <span className="text-[8px] text-stone-400 uppercase tracking-tight">Host</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 2. Location and Venues (Event Ko Layout & Grounds) */}
          <div className="bg-white border border-[#E6E1D8] p-8 sm:p-10 rounded-[2px]">
            <div className="flex items-center justify-between mb-2">
              <span className="editorial-pretitle">Event Grounds &amp; Stage</span>
              <span className="text-[10px] uppercase tracking-wider font-semibold text-[#A07840]">
                Stage &amp; Gate Plan
              </span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-light text-[#181716] mb-3">
              Location and Venues
            </h2>
            <p className="text-stone-500 text-xs sm:text-sm font-light mb-6">
              Familiarize yourself with the seating tiers, stage proximity, emergency exits, and hospitality counters for {event.venue}.
            </p>

            {/* Schematic Diagram Card */}
            <div className="border border-stone-200 rounded-[2px] overflow-hidden bg-stone-900 text-white shadow-sm">
              <div className="p-6 sm:p-8 bg-gradient-to-b from-[#181716] via-[#121316] to-[#0E0F12]">
                {/* Main Stage Banner */}
                <div className="w-full max-w-md mx-auto mb-6 py-2.5 px-4 bg-gradient-to-r from-amber-600/30 via-[#C5A059]/40 to-amber-600/30 border border-[#C5A059]/60 rounded text-center shadow-md">
                  <span className="text-[10px] uppercase tracking-[0.25em] font-bold text-[#E5D2A5] flex items-center justify-center gap-2">
                    <span>⚡</span> MAIN PERFORMANCE STAGE <span>⚡</span>
                  </span>
                </div>

                {/* Seating & Zone Layout */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-lg mx-auto mb-6 text-center text-xs">
                  <div className="border border-red-500/40 bg-red-950/40 p-3.5 rounded">
                    <span className="text-[9px] uppercase tracking-widest text-red-400 font-bold block mb-1">ZONE A</span>
                    <p className="font-serif text-white font-medium">VIP Fan Pit</p>
                    <p className="text-[10px] text-stone-400 mt-0.5">Front stage standing</p>
                  </div>
                  <div className="border border-[#C5A059]/40 bg-[#C5A059]/15 p-3.5 rounded">
                    <span className="text-[9px] uppercase tracking-widest text-[#C5A059] font-bold block mb-1">ZONE B</span>
                    <p className="font-serif text-white font-medium">Seated Tier</p>
                    <p className="text-[10px] text-stone-400 mt-0.5">Direct sightlines</p>
                  </div>
                  <div className="border border-emerald-500/40 bg-emerald-950/40 p-3.5 rounded">
                    <span className="text-[9px] uppercase tracking-widest text-emerald-400 font-bold block mb-1">ZONE C</span>
                    <p className="font-serif text-white font-medium">General Lawn</p>
                    <p className="text-[10px] text-stone-400 mt-0.5">Open festival zone</p>
                  </div>
                </div>

                {/* Key Points Navigation */}
                <div className="flex flex-wrap items-center justify-center gap-4 pt-4 border-t border-white/10 text-[10px] text-stone-300">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400"></span> Entry Gate 1 &amp; 2
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-amber-400"></span> Beverage &amp; Food Alley
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-blue-400"></span> First Aid &amp; Help Desk
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-red-400"></span> Emergency Exits
                  </span>
                </div>
              </div>

              <div className="bg-[#121316] border-t border-white/10 px-6 py-2.5 flex flex-col sm:flex-row items-center justify-between text-xs text-stone-400 gap-2">
                <span className="text-[11px]">📍 Venue configuration supervised by Krazy Nepal safety marshals.</span>
                <span className="text-[10px] text-[#C5A059] uppercase tracking-wider font-semibold">Official Gate Map</span>
              </div>
            </div>
          </div>

          {/* 3. Offer (Exclusive Event Discounts & Organizer Perks) */}
          <div className="bg-white border border-[#E6E1D8] p-8 sm:p-10 rounded-[2px]">
            <div className="flex items-center justify-between mb-2">
              <span className="editorial-pretitle">Guest Experience &amp; Inclusions</span>
              <span className="text-[10px] uppercase tracking-wider font-semibold bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-0.5 rounded-[2px]">
                ★ Exclusive Offers
              </span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-light text-[#181716] mb-3">
              Special Offers &amp; Perks
            </h2>
            <p className="text-stone-500 text-xs sm:text-sm font-light mb-6">
              Complimentary refreshments, special discounts (up to 50% off select festival perks), and hospitality provided by the organizer.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-start gap-3.5 p-4 bg-[#FAF8F5] border border-[#E6E1D8] rounded-[2px]">
                <span className="text-2xl shrink-0">💧</span>
                <div>
                  <h4 className="text-xs font-semibold text-[#181716] uppercase tracking-wider">Free Mineral Water &amp; Refreshments</h4>
                  <p className="text-[11px] text-stone-500 font-light mt-1">
                    Complimentary packaged water bottles &amp; welcome drink stations available inside the venue for all ticket tiers.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3.5 p-4 bg-[#FAF8F5] border border-[#E6E1D8] rounded-[2px]">
                <span className="text-2xl shrink-0">🎁</span>
                <div>
                  <h4 className="text-xs font-semibold text-[#181716] uppercase tracking-wider">Festival Gift Hampers</h4>
                  <p className="text-[11px] text-stone-500 font-light mt-1">
                    Commemorative festival wristbands &amp; partner goodie bags distributed at gates for early ticket holders.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3.5 p-4 bg-[#FAF8F5] border border-[#E6E1D8] rounded-[2px]">
                <span className="text-2xl shrink-0">⚡</span>
                <div>
                  <h4 className="text-xs font-semibold text-[#181716] uppercase tracking-wider">Priority QR Fast-Track</h4>
                  <p className="text-[11px] text-stone-500 font-light mt-1">
                    Instant contactless verification with digital QR passes at dedicated fast-lane security checkpoints.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3.5 p-4 bg-[#FAF8F5] border border-[#E6E1D8] rounded-[2px]">
                <span className="text-2xl shrink-0">🍽️</span>
                <div>
                  <h4 className="text-xs font-semibold text-[#181716] uppercase tracking-wider">Curated Food Court Access</h4>
                  <p className="text-[11px] text-stone-500 font-light mt-1">
                    Special discounts on authentic food vendors and verified artisanal snack counters across grounds.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 4. Terms & Conditions (Particularly of this event) */}
          <div className="bg-white border border-[#E6E1D8] p-8 sm:p-10 rounded-[2px]">
            <div className="flex items-center justify-between mb-2">
              <span className="editorial-pretitle">Platform &amp; Event Regulations</span>
              <span className="text-[10px] uppercase tracking-wider font-semibold text-stone-400">
                Admission Policies
              </span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-light text-[#181716] mb-4">
              Terms &amp; Conditions
            </h2>
            <div className="space-y-4 text-xs sm:text-sm text-stone-600 font-light leading-relaxed">
              <div className="border-b border-[#F0ECE4] pb-3">
                <h4 className="font-semibold text-stone-900 text-xs uppercase tracking-wider mb-1 flex items-center gap-2">
                  <span>1.</span> Admission Pass &amp; Entry Verification
                </h4>
                <p className="text-[12px] text-stone-500">
                  Each issued digital pass is valid for one (1) attendee entry only. The official encrypted QR code must be presented at the gate scanners. Re-entry after leaving the venue perimeter is strictly subject to security approval.
                </p>
              </div>
              <div className="border-b border-[#F0ECE4] pb-3">
                <h4 className="font-semibold text-stone-900 text-xs uppercase tracking-wider mb-1 flex items-center gap-2">
                  <span>2.</span> Identification &amp; Age Policy
                </h4>
                <p className="text-[12px] text-stone-500">
                  All guests must carry a valid government-issued photo ID (Citizenship, Passport, or Driving License) matching the attendee name. Events are open to all ages unless specifically labeled as 18+ on the pass tier.
                </p>
              </div>
              <div className="border-b border-[#F0ECE4] pb-3">
                <h4 className="font-semibold text-stone-900 text-xs uppercase tracking-wider mb-1 flex items-center gap-2">
                  <span>3.</span> Security, Conduct &amp; Prohibited Items
                </h4>
                <p className="text-[12px] text-stone-500">
                  Outside alcoholic beverages, sharp items, commercial video equipment without press pass, and unauthorized merchandise sales are strictly prohibited. Security staff reserves the right of admission.
                </p>
              </div>
              <div>
                <h4 className="font-semibold text-stone-900 text-xs uppercase tracking-wider mb-1 flex items-center gap-2">
                  <span>4.</span> Refunds, Weather &amp; Event Postponement
                </h4>
                <p className="text-[12px] text-stone-500">
                  All ticket bookings are non-refundable once confirmed. In the event of force majeure, natural weather disruptions, or date rescheduling, all valid passes automatically transfer to the newly announced schedule.
                </p>
              </div>
            </div>
          </div>

          {/* 5. Share It (Facebook, Twitter, Insta) */}
          <div className="bg-gradient-to-br from-[#121316] via-[#1a1b20] to-[#0E0F12] text-white p-8 sm:p-10 rounded-[2px] border border-white/10 shadow-editorial">
            <div className="max-w-2xl">
              <span className="text-[10px] uppercase tracking-[0.25em] font-semibold text-[#DFBF7A] block mb-1">
                Community Spread
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-light text-white mb-2">
                Share It (Facebook, Twitter, Instagram)
              </h2>
              <p className="text-white/70 text-xs sm:text-sm font-light mb-6">
                Tell your squad, invite friends, and share {event.title} across your favorite social channels!
              </p>
            </div>

            {/* Social Action Buttons */}
            <div className="flex flex-wrap items-center gap-3">
              {/* Facebook */}
              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 bg-[#1877F2] hover:bg-[#166fe5] text-white py-2.5 px-4 rounded-[2px] text-xs font-medium transition-all shadow-md active:scale-95"
              >
                <span className="font-bold text-sm">f</span>
                <span>Facebook</span>
              </a>

              {/* Twitter / X */}
              <a
                href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(`Check out ${event.title} on Krazy Nepal!`)}&url=${encodeURIComponent(shareUrl)}&hashtags=KrazyNepal,Events,LiveShows`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 bg-black hover:bg-neutral-900 text-white border border-white/20 py-2.5 px-4 rounded-[2px] text-xs font-medium transition-all shadow-md active:scale-95"
              >
                <span className="font-bold text-sm">𝕏</span>
                <span>Twitter</span>
              </a>

              {/* Instagram */}
              <button
                type="button"
                onClick={async () => {
                  await handleCopyLink();
                  window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer');
                }}
                className="flex items-center gap-2 bg-gradient-to-r from-[#833ab4] via-[#fd1d1d] to-[#fcb045] hover:opacity-90 text-white py-2.5 px-4 rounded-[2px] text-xs font-medium transition-all shadow-md active:scale-95"
              >
                <span className="font-bold text-sm">📷</span>
                <span>Instagram</span>
              </button>

              {/* Copy Direct Link */}
              <button
                type="button"
                onClick={handleCopyLink}
                className="flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white border border-white/10 py-2.5 px-4 rounded-[2px] text-xs font-medium transition-all active:scale-95"
              >
                <span>📋</span>
                <span>Copy Link</span>
              </button>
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
                          if (!isSoldOut) {
                            setSelCat(cat);
                            if (qty > (cat.available_quantity ?? 1)) {
                              setQty(Math.max(1, cat.available_quantity ?? 1));
                            }
                          }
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
