'use client';
// ── HotelCard ─────────────────────────────────────────────────────────────────
import Link from 'next/link';
import { motion } from 'framer-motion';
import type { Hotel } from '@/types';

export default function HotelCard({ hotel }: { hotel: Hotel }) {
  const gradients: Record<string, string> = {
    Luxury:   'from-emerald-900 to-emerald-700',
    Boutique: 'from-violet-900 to-violet-700',
    Resort:   'from-amber-900  to-amber-700',
    Villa:    'from-blue-900   to-blue-700',
  };
  const gradient = gradients[hotel.type] ?? 'from-stone-800 to-stone-600';

  return (
    <Link href={`/hotels/${hotel.slug}`}>
      <motion.article
        whileHover={{ y: -4, boxShadow: '0 20px 40px rgba(0,0,0,0.12)' }}
        transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        className="bg-white border border-stone-200 rounded-2xl overflow-hidden cursor-pointer group"
      >
        {/* Image / cover */}
        <div className={`h-28 sm:h-48 bg-gradient-to-br ${gradient} flex items-center justify-center relative`}>
          {hotel.cover_image
            ? <img src={hotel.cover_image} alt={hotel.name} className="w-full h-full object-cover" />
            : <span className="text-3xl sm:text-5xl opacity-70">🏨</span>
          }
          {hotel.is_featured && (
            <span className="absolute top-2 left-2 sm:top-3 sm:left-3 bg-amber-400 text-stone-900 text-[8px] sm:text-[10px] font-bold px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-full tracking-wide">
              FEATURED
            </span>
          )}
          <span className="absolute top-2 right-2 sm:top-3 sm:right-3 bg-black/50 text-white text-[8px] sm:text-[10px] font-semibold px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-full">
            {hotel.type}
          </span>
        </div>

        {/* Body */}
        <div className="p-2.5 sm:p-4">
          <p className="text-[8px] sm:text-[10px] font-semibold tracking-[1px] sm:tracking-[1.5px] uppercase text-amber-600 mb-0.5 sm:mb-1">{hotel.type}</p>
          <h3 className="font-serif text-sm sm:text-lg font-normal leading-tight mb-1 group-hover:text-amber-700 transition-colors truncate">
            {hotel.name}
          </h3>
          <p className="text-[10px] sm:text-[12px] text-stone-500 flex items-center gap-0.5 sm:gap-1 mb-2 sm:mb-3 truncate">
            <span>📍</span>{hotel.address?.city ?? 'Tarahara'}, {hotel.address?.country ?? 'Nepal'}
          </p>
          <div className="flex justify-between items-center pt-2 sm:pt-3 border-t border-stone-100">
            <div>
              <span className="text-sm sm:text-lg font-semibold">Rs. {hotel.rooms?.[0]?.base_price ?? '—'}</span>
              <span className="text-[9px] sm:text-xs text-stone-400 ml-0.5 sm:ml-1">/night</span>
            </div>
            <div className="text-right">
              <p className="text-amber-400 text-[10px] sm:text-sm">{'★'.repeat(Math.floor(hotel.avg_rating || 4))}</p>
              <p className="text-[8px] sm:text-[11px] text-stone-400">{hotel.avg_rating} · {hotel.review_count} revs</p>
            </div>
          </div>
        </div>
      </motion.article>
    </Link>
  );
}
