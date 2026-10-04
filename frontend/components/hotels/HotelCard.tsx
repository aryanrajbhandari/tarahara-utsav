'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import type { PartyPalace } from '@/types';

export default function HotelCard({ hotel }: { hotel: PartyPalace }) {
  const minPrice = hotel.rooms?.[0]?.base_price || hotel.halls?.[0]?.base_price;
  const maxGuests = hotel.capacity || hotel.rooms?.[0]?.max_guests || 250;
  const location = `${hotel.address?.city ?? 'Tarahara'}, ${hotel.address?.country ?? 'Nepal'}`;

  // Map venue type or fallback
  const venueType = hotel.type || 'Party Palace';

  return (
    <Link href={`/hotels/${hotel.slug}`} className="block h-full group">
      <article className="bg-white border border-[#E6E1D8] hover:border-[#C5A059]/70 transition-all duration-300 rounded-[2px] overflow-hidden flex flex-col h-full shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-[0_15px_30px_rgba(0,0,0,0.08)]">
        {/* Predictable Venue Photography Container */}
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#181716]">
          {hotel.cover_image ? (
            <motion.img
              src={hotel.cover_image}
              alt={hotel.name}
              className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-stone-900 text-white/30 text-3xl font-serif">
              🏛
            </div>
          )}

          {/* Venue Category Badges */}
          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
            <span className="bg-[#8A1F2D] text-white text-[9px] font-semibold tracking-[0.16em] uppercase px-2 py-0.5 rounded-[1px] shadow-sm">
              Party Palace
            </span>
            {hotel.is_featured && (
              <span className="bg-[#0E0F12]/80 backdrop-blur-sm text-[#C5A059] text-[9px] font-medium tracking-[0.12em] uppercase px-2 py-0.5 rounded-[1px] border border-white/10">
                Featured Venue
              </span>
            )}
          </div>

          {/* Rating */}
          {hotel.avg_rating > 0 && (
            <div className="absolute bottom-2.5 right-3 text-white text-[11px] font-medium flex items-center gap-1 drop-shadow-sm bg-black/40 px-2 py-0.5 rounded-[1px]">
              <span className="text-[#C5A059]">★</span>
              <span>{hotel.avg_rating.toFixed(1)}</span>
              <span className="text-white/60 text-[10px]">({hotel.review_count})</span>
            </div>
          )}
        </div>

        {/* Content Section */}
        <div className="p-4 sm:p-5 flex flex-col justify-between flex-1 bg-white">
          <div>
            <div className="flex items-center justify-between text-[10px] tracking-[0.2em] uppercase text-[#A07840] font-medium mb-1">
              <span>{venueType}</span>
              <span className="text-stone-400 font-sans tracking-normal">
                Capacity: {maxGuests}+ Guests
              </span>
            </div>

            <h3 className="font-serif text-lg sm:text-xl font-normal text-[#181716] group-hover:text-[#8A1F2D] transition-colors duration-200 line-clamp-1 mb-1.5">
              {hotel.name}
            </h3>

            <p className="text-xs text-stone-500 font-light flex items-center gap-1 mb-3 line-clamp-1">
              <span className="text-stone-400">📍</span>
              {location}
            </p>
          </div>

          {/* Price & Action */}
          <div className="pt-3 border-t border-[#F0ECE4] flex items-baseline justify-between mt-auto">
            <div>
              <span className="text-[10px] text-stone-400 uppercase tracking-wider block font-light">Rate From</span>
              <div className="flex items-baseline gap-1">
                <span className="font-serif text-base sm:text-lg font-medium text-[#181716]">
                  {minPrice ? `NPR ${minPrice.toLocaleString()}` : 'Contact for Quote'}
                </span>
                <span className="text-[10px] text-stone-400 font-light">/ event</span>
              </div>
            </div>

            <span className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#8A1F2D] group-hover:translate-x-1 transition-transform duration-200 flex items-center gap-1">
              <span>View Venue</span>
              <span>→</span>
            </span>
          </div>
        </div>
      </article>
    </Link>
  );
}

export const PartyPalaceCard = HotelCard;

