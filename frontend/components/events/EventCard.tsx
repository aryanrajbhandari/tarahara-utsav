'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import type { Event } from '@/types';

const CATEGORY_EMOJI: Record<string, string> = {
  Music:    '🎵',
  Art:      '🎨',
  Food:     '🍜',
  Wellness: '🧘',
  Sports:   '⚽',
};

export default function EventCard({ event }: { event: Event }) {
  const dt    = new Date(event.start_datetime);
  const month = dt.toLocaleString('en', { month: 'short' });
  const day   = dt.getDate();
  const time  = dt.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' });
  const emoji = CATEGORY_EMOJI[event.category] ?? '🎟';

  const categories   = event.ticket_categories || [];
  const totalCap     = categories.reduce((s, c) => s + (c.total_quantity || 0), 0);
  const availableCap = categories.reduce((s, c) => s + (c.available_quantity || 0), 0);
  const minPrice     = categories.length > 0 ? Math.min(...categories.map((c) => c.price)) : 0;

  return (
    <Link href={`/events/${event.slug}`}>
      <motion.article
        whileHover={{ x: 4 }}
        transition={{ type: 'spring', stiffness: 300, damping: 24 }}
        className="bg-white border border-stone-200 rounded-2xl p-3 sm:p-5 flex flex-col sm:flex-row gap-3 sm:gap-4 h-full cursor-pointer group hover:border-amber-300/60 transition-colors"
      >
        {/* Date pill */}
        <div className="bg-stone-900 text-amber-400 rounded-xl px-2.5 py-1.5 sm:px-3.5 sm:py-2.5 text-center shrink-0 flex sm:flex-col items-center sm:justify-center gap-1.5 sm:gap-0 min-w-0 sm:min-w-[56px]">
          <p className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wide">{month}</p>
          <p className="font-serif text-sm sm:text-2xl font-light leading-none sm:leading-tight">{day}</p>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <p className="text-[9px] sm:text-[10px] font-semibold tracking-[1px] sm:tracking-[1.5px] uppercase text-amber-600 mb-0.5 sm:mb-1">
            {emoji} {event.category}
          </p>
          <h3 className="font-serif text-sm sm:text-lg leading-snug mb-1 sm:mb-1.5 group-hover:text-amber-700 transition-colors truncate">
            {event.title}
          </h3>
          <div className="flex flex-col sm:flex-row sm:gap-4 gap-1 text-[10px] sm:text-[12px] text-stone-500">
            <span className="truncate">📍 {event.venue}</span>
            <span>🕐 {time}</span>
            <span className="hidden sm:inline">🎟 {availableCap}/{totalCap} tickets</span>
          </div>
        </div>

        {/* Price + CTA */}
        <div className="shrink-0 flex sm:flex-col items-center sm:items-end justify-between gap-2 border-t sm:border-t-0 border-stone-100 pt-2 sm:pt-0">
          <span className="font-semibold text-sm sm:text-lg">Rs. {minPrice}</span>
          <span className="text-[10px] sm:text-[11px] font-semibold bg-stone-900 text-amber-400 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg group-hover:bg-amber-400 group-hover:text-stone-900 transition-colors">
            Book
          </span>
        </div>
      </motion.article>
    </Link>
  );
}
