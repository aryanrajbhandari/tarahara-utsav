'use client';

import { useEffect, useState, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { hotelsApi } from '@/lib/api';
import type { Hotel } from '@/types';
import HotelCard from '@/components/hotels/HotelCard';
import SectionSkeleton from '@/components/shared/SectionSkeleton';

const TYPES   = ['All', 'Luxury', 'Boutique', 'Resort', 'Villa'];
const SORT_OPTIONS = [
  { label: 'Newest',          value: 'created_at' },
  { label: 'Price: Low–High', value: 'price_asc'  },
  { label: 'Top Rated',       value: 'rating'     },
];

function HotelsContent() {
  const searchParams = useSearchParams();
  const [hotels,   setHotels]   = useState<Hotel[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [type,     setType]     = useState('All');
  const [sort,     setSort]     = useState('created_at');
  const [page,     setPage]     = useState(1);
  const [total,    setTotal]    = useState(0);
  const [isHotelsEnabled, setIsHotelsEnabled] = useState<boolean | null>(null);
  const LIMIT = 12;

  useEffect(() => {
    hotelsApi.getStatus()
      .then((res) => {
        setIsHotelsEnabled(res.data.is_hotel_section_enabled);
      })
      .catch((err) => {
        console.error(err);
        setIsHotelsEnabled(true);
      });
  }, []);

  const fetchHotels = useCallback(async () => {
    if (isHotelsEnabled === false) return;
    setLoading(true);
    const q   = searchParams.get('q')        ?? undefined;
    const ci  = searchParams.get('check_in') ?? undefined;
    const co  = searchParams.get('check_out') ?? undefined;
    const g   = searchParams.get('guests')   ?? undefined;

    try {
      const params: Record<string, unknown> = { page, limit: LIMIT };
      if (type !== 'All') params.type = type;
      if (q)  { params.q = q; }

      const res = q
        ? await hotelsApi.search(q, { ...params, check_in: ci, check_out: co, guests: g })
        : await hotelsApi.list(params);

      setHotels(res.data.data ?? []);
      setTotal(res.data.total ?? 0);
    } finally {
      setLoading(false);
    }
  }, [type, sort, page, searchParams, isHotelsEnabled]);

  useEffect(() => { fetchHotels(); }, [fetchHotels]);

  if (isHotelsEnabled === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50">
        <div className="animate-pulse text-stone-400">Loading Hotels...</div>
      </div>
    );
  }

  if (!isHotelsEnabled) {
    return (
      <div className="min-h-screen bg-stone-900 flex flex-col items-center justify-center text-center px-6 pt-16">
        <div className="w-24 h-24 rounded-full bg-amber-400/10 border-2 border-amber-400/20 flex items-center justify-center mb-6">
          <span className="text-5xl">🏨</span>
        </div>
        <h1 className="font-serif text-3xl font-light text-white mb-3">Hotel Bookings Paused</h1>
        <p className="text-stone-400 text-sm max-w-md leading-relaxed mb-8">
          Our accommodation booking service is temporarily deactivated. Check back later or explore our events and shop items.
        </p>
        <div className="flex gap-3">
          <a href="/events" className="bg-amber-400 hover:bg-amber-300 text-stone-900 font-semibold px-6 py-2.5 rounded-xl text-sm transition-all">
            Explore Events
          </a>
          <a href="/shop" className="bg-stone-800 hover:bg-stone-700 text-white border border-white/10 font-semibold px-6 py-2.5 rounded-xl text-sm transition-all">
            Browse Shop
          </a>
        </div>
      </div>
    );
  }

  const pages = Math.ceil(total / LIMIT);
  const q     = searchParams.get('q');

  return (
    <>
      {/* Header */}
      <div className="bg-stone-900 pt-20 pb-10 px-6">
        <div className="max-w-7xl mx-auto">
          <p className="text-[11px] font-semibold tracking-[3px] uppercase text-amber-400 mb-3">Accommodations</p>
          <h1 className="font-serif text-5xl font-light text-white">
            {q ? `Results for "${q}"` : 'Find your perfect stay'}
          </h1>
          {total > 0 && (
            <p className="text-white/40 text-sm mt-2">{total} properties available</p>
          )}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-10">
        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 mb-8">
          {TYPES.map((t) => (
            <button
              key={t}
              onClick={() => { setType(t); setPage(1); }}
              className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-all ${
                type === t
                  ? 'bg-stone-900 text-amber-400 border-stone-900'
                  : 'bg-white text-stone-500 border-stone-200 hover:border-stone-400'
              }`}
            >
              {t}
            </button>
          ))}
          <select
            value={sort}
            onChange={(e) => { setSort(e.target.value); setPage(1); }}
            className="ml-auto border border-stone-200 rounded-full px-4 py-1.5 text-sm outline-none cursor-pointer bg-white"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>

        {/* Grid */}
        {loading ? (
          <SectionSkeleton count={12} />
        ) : hotels.length === 0 ? (
          <div className="text-center py-20 text-stone-400">
            <p className="text-4xl mb-4">🏨</p>
            <p className="text-lg font-serif">No properties found</p>
            <p className="text-sm mt-1">Try adjusting your filters</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">
            {hotels.map((h, i) => (
              <motion.div
                key={h.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
              >
                <HotelCard hotel={h} />
              </motion.div>
            ))}
          </div>
        )}

        {/* Pagination */}
        {pages > 1 && (
          <div className="flex justify-center gap-2 mt-10">
            <button
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
              className="px-4 py-2 rounded-lg border border-stone-200 text-sm disabled:opacity-40 hover:bg-stone-50"
            >
              ← Prev
            </button>
            {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                onClick={() => setPage(p)}
                className={`w-9 h-9 rounded-lg text-sm font-medium ${
                  p === page ? 'bg-stone-900 text-amber-400' : 'border border-stone-200 hover:bg-stone-50'
                }`}
              >
                {p}
              </button>
            ))}
            <button
              disabled={page === pages}
              onClick={() => setPage(page + 1)}
              className="px-4 py-2 rounded-lg border border-stone-200 text-sm disabled:opacity-40 hover:bg-stone-50"
            >
              Next →
            </button>
          </div>
        )}
      </div>
    </>
  );
}

export default function HotelsPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-stone-50">
        <div className="animate-pulse text-stone-400">Loading Hotels...</div>
      </div>
    }>
      <HotelsContent />
    </Suspense>
  );
}
