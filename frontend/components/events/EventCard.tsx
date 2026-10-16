'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import type { Event } from '@/types';

export default function EventCard({ event }: { event: Event }) {
  const dt = new Date(event.start_datetime);
  const month = dt.toLocaleString('en', { month: 'short' });
  const day = dt.getDate();
  const time = dt.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' });

  const categories = event.ticket_categories || [];
  const minPrice = categories.length > 0 ? Math.min(...categories.map((c) => c.price)) : 0;
  const availableCap = categories.reduce((s, c) => s + (c.available_quantity || 0), 0);

  return (
    <Link href={`/events/${event.slug}`} className="block h-full group">
      <article className="bg-white border border-[#E6E1D8] hover:border-[#C5A059]/70 transition-all duration-300 rounded-[2px] overflow-hidden flex flex-col h-full shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-[0_15px_30px_rgba(0,0,0,0.08)]">
        {/* Predictable 16:10 Event Image Container */}
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-stone-900">
          {event.cover_image ? (
            <motion.img
              src={event.cover_image}
              alt={event.title}
              className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-4xl text-white/20">
              🎟
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20" />

          {/* Date Tag Overlay */}
          <div className="absolute top-3 left-3 bg-[#0E0F12]/85 backdrop-blur-sm text-white px-2.5 py-1 text-center rounded-[1px] border border-white/10">
            <span className="text-[9px] font-semibold uppercase tracking-wider text-[#C5A059] block">
              {month}
            </span>
            <span className="font-serif text-lg font-light leading-none block">
              {day}
            </span>
          </div>

          {/* Category Tag */}
          <div className="absolute top-3 right-3 bg-[#8A1F2D] text-white text-[9px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-[1px]">
            {event.category}
          </div>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-5 flex flex-col justify-between flex-1 bg-white">
          <div>
            <div className="flex items-center justify-between text-[10px] tracking-[0.2em] uppercase text-[#A07840] font-medium mb-1">
              <span>Community Event</span>
              {availableCap > 0 ? (
                <span className="text-emerald-700 bg-emerald-50 border border-emerald-200/60 font-semibold px-2 py-0.5 rounded text-[9px] tracking-normal">
                  {availableCap} Passes Left
                </span>
              ) : categories.length > 0 ? (
                <span className="text-red-600 bg-red-50 border border-red-200/60 font-semibold px-2 py-0.5 rounded text-[9px] tracking-normal">
                  Sold Out
                </span>
              ) : null}
            </div>

            <h3 className="font-serif text-lg sm:text-xl font-normal text-[#181716] group-hover:text-[#8A1F2D] transition-colors duration-200 line-clamp-1 mb-1.5">
              {event.title}
            </h3>

            <p className="text-xs text-stone-500 font-light flex items-center gap-1.5 mb-1 line-clamp-1">
              <span className="text-stone-400">📍</span>
              {event.venue}
            </p>

            <p className="text-xs text-stone-400 font-light flex items-center gap-1.5 mb-3">
              <span>🕐</span>
              {time}
            </p>
          </div>

          {/* Price & Action */}
          <div className="pt-3 border-t border-[#F0ECE4] flex items-baseline justify-between mt-auto">
            <div>
              <span className="text-[10px] text-stone-400 uppercase tracking-wider block font-light">Admission</span>
              <span className="font-serif text-base sm:text-lg font-medium text-[#181716]">
                {minPrice > 0 ? `NPR ${minPrice.toLocaleString()}` : 'Free Entry'}
              </span>
            </div>

            <span className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#8A1F2D] group-hover:translate-x-1 transition-transform duration-200 flex items-center gap-1">
              <span>{availableCap > 0 ? 'Get Tickets' : 'View Event'}</span>
              <span>→</span>
            </span>
          </div>
        </div>
      </article>
    </Link>
  );
}
