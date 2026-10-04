'use client';

import { useEffect, useState, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { hotelsApi } from '@/lib/api';
import type { Hotel } from '@/types';
import HotelCard from '@/components/hotels/HotelCard';
import SectionSkeleton from '@/components/shared/SectionSkeleton';
import PromotedVenueBanner from '@/components/ads/PromotedVenueBanner';
import Link from 'next/link';

const TYPES = ['All', 'Party Palace', 'Banquet Hall', 'Resort Venue', 'Open Lawn'];
const SORT_OPTIONS = [
  { label: 'Featured Venues', value: 'created_at' },
  { label: 'Price: Low to High', value: 'price_asc' },
  { label: 'Highest Rated', value: 'rating' },
];

function VenuesContent() {
  const searchParams = useSearchParams();
  const [venues, setVenues] = useState<Hotel[]>([]);
  const [loading, setLoading] = useState(true);
  const [type, setType] = useState('All');
  const [sort, setSort] = useState('created_at');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [isVenuesEnabled, setIsVenuesEnabled] = useState<boolean | null>(null);
  const LIMIT = 12;

  useEffect(() => {
    hotelsApi.getStatus()
      .then((res) => {
        setIsVenuesEnabled(res.data.is_party_palace_section_enabled ?? res.data.is_hotel_section_enabled ?? true);
      })
      .catch((err) => {
        console.error(err);
        setIsVenuesEnabled(true);
      });
  }, []);

  const fetchVenues = useCallback(async () => {
    if (isVenuesEnabled === false) return;
    setLoading(true);
    const q = searchParams.get('q') ?? undefined;
    const ci = searchParams.get('check_in') ?? undefined;
    const co = searchParams.get('check_out') ?? undefined;
    const g = searchParams.get('guests') ?? undefined;

    try {
      const params: Record<string, unknown> = { page, limit: LIMIT, sort };
      // Map UI categories to backend filter if not 'All'
      if (type !== 'All') {
        if (type === 'Resort Venue') params.type = 'Resort';
        else if (type === 'Open Lawn') params.type = 'Villa';
        else params.type = type;
      }
      if (q) { params.q = q; }

      const res = q
        ? await hotelsApi.search(q, { ...params, check_in: ci, check_out: co, guests: g })
        : await hotelsApi.list(params);

      setVenues(res.data.data ?? []);
      setTotal(res.data.total ?? 0);
    } finally {
      setLoading(false);
    }
  }, [type, sort, page, searchParams, isVenuesEnabled]);

  useEffect(() => {
    fetchVenues();
  }, [fetchVenues]);

  if (isVenuesEnabled === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF8F5]">
        <div className="text-center">
          <p className="font-serif text-2xl text-stone-500 font-light animate-pulse">
            Connecting to Venue Directory…
          </p>
        </div>
      </div>
    );
  }

  if (!isVenuesEnabled) {
    return (
      <div className="min-h-screen bg-[#0E0F12] flex flex-col items-center justify-center text-center px-6 pt-24 pb-16">
        <div className="w-20 h-20 rounded-[2px] bg-white/[0.04] border border-white/10 flex items-center justify-center mb-6">
          <span className="text-3xl text-[#C5A059]">🏛</span>
        </div>
        <span className="text-[10px] uppercase tracking-[0.25em] text-[#C5A059] block mb-2">Notice</span>
        <h1 className="font-serif text-3xl sm:text-4xl font-light text-white mb-4">Venue Bookings Temporarily Paused</h1>
        <p className="text-white/60 text-sm max-w-md leading-relaxed mb-8 font-light">
          Our party palace and venue booking directory is currently undergoing system upgrades. Explore ongoing cultural events and community voting in the meantime.
        </p>
        <div className="flex flex-wrap gap-4 justify-center">
          <Link href="/events" className="btn-resort-primary">
            Explore Events &amp; Festivals →
          </Link>
          <Link href="/voting" className="btn-resort-outline-white">
            Participate in Voting
          </Link>
        </div>
      </div>
    );
  }

  const pages = Math.ceil(total / LIMIT);
  const q = searchParams.get('q');

  return (
    <div className="min-h-screen bg-[#FAF8F5]">
      {/* ── Editorial Header ─────────────────────────────────────────────── */}
      <div className="bg-[#0E0F12] pt-32 pb-16 sm:pb-20 px-6 sm:px-8 border-b border-white/10 relative overflow-hidden">
        <div className="relative z-10 max-w-7xl mx-auto">
          <span className="text-[10px] sm:text-[11px] font-semibold tracking-[0.25em] uppercase text-[#DFBF7A] mb-3 block">
            The Venue Marketplace
          </span>
          <h1 className="font-serif text-4xl sm:text-6xl font-light text-white leading-tight">
            {q ? `Venues for "${q}"` : 'Party Palaces & Celebration Venues'}
          </h1>
          <p className="text-white/60 text-sm sm:text-base font-light mt-3 max-w-2xl leading-relaxed">
            Discover verified banquet halls, party palaces, and open lawn spaces across Nepal for weddings, birthdays, galas, and community receptions.
          </p>
          {total > 0 && (
            <p className="text-[#C5A059] text-xs uppercase tracking-widest mt-4 font-medium">
              {total} {total === 1 ? 'Venue Available' : 'Celebration Venues Catalogued'}
            </p>
          )}
        </div>
      </div>

      {/* ── Content & Filters ────────────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-6 sm:px-8 py-12 sm:py-16">
        {/* Promoted Party Palace Spotlight Banner */}
        <PromotedVenueBanner />

        {/* Category Tabs & Sort */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-8 mb-10 border-b border-[#E6E1D8]">
          <div className="flex flex-wrap items-center gap-2">
            {TYPES.map((t) => (
              <button
                key={t}
                onClick={() => { setType(t); setPage(1); }}
                className={`px-4 py-2 text-xs uppercase tracking-[0.14em] font-medium transition-all duration-200 rounded-[2px] border ${
                  type === t
                    ? 'bg-[#0E0F12] text-[#C5A059] border-[#0E0F12]'
                    : 'bg-white text-stone-600 border-[#E6E1D8] hover:border-[#181716] hover:text-[#181716]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] uppercase tracking-wider text-stone-400 font-light hidden sm:inline">Sort:</span>
            <select
              value={sort}
              onChange={(e) => { setSort(e.target.value); setPage(1); }}
              className="border border-[#E6E1D8] rounded-[2px] px-3.5 py-2 text-xs font-sans tracking-wide outline-none cursor-pointer bg-white text-[#181716] focus:border-[#C5A059]"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Venues Grid */}
        {loading ? (
          <SectionSkeleton count={8} />
        ) : venues.length === 0 ? (
          <div className="text-center py-24 bg-white border border-[#E6E1D8] rounded-[2px]">
            <p className="font-serif text-3xl text-stone-400 font-light mb-2">No venues match your criteria</p>
            <p className="text-xs text-stone-500 font-light mb-6">Try selecting another venue category or clearing your search</p>
            <button
              onClick={() => { setType('All'); setSort('created_at'); setPage(1); }}
              className="btn-resort-outline"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-8">
            {venues.map((v, i) => (
              <motion.div
                key={v.id}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04, duration: 0.5 }}
              >
                <HotelCard hotel={v} />
              </motion.div>
            ))}
          </div>
        )}

        {/* Pagination */}
        {pages > 1 && (
          <div className="flex justify-center items-center gap-2 mt-16 pt-8 border-t border-[#E6E1D8]">
            <button
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-4 py-2 border border-[#E6E1D8] text-xs uppercase tracking-wider text-stone-600 disabled:opacity-30 hover:border-[#181716] transition-colors rounded-[2px] bg-white"
            >
              ← Prev
            </button>
            {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                onClick={() => setPage(p)}
                className={`w-9 h-9 text-xs font-serif transition-colors rounded-[2px] ${
                  p === page
                    ? 'bg-[#0E0F12] text-[#C5A059] font-bold'
                    : 'bg-white border border-[#E6E1D8] text-stone-700 hover:border-stone-400'
                }`}
              >
                {p}
              </button>
            ))}
            <button
              disabled={page === pages}
              onClick={() => setPage((p) => p + 1)}
              className="px-4 py-2 border border-[#E6E1D8] text-xs uppercase tracking-wider text-stone-600 disabled:opacity-30 hover:border-[#181716] transition-colors rounded-[2px] bg-white"
            >
              Next →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function VenuesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FAF8F5]">
          <div className="animate-pulse text-stone-400 font-serif text-xl">Loading Venues…</div>
        </div>
      }
    >
      <VenuesContent />
    </Suspense>
  );
}
