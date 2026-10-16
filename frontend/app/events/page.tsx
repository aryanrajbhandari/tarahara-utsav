'use client';

import { useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { eventsApi } from '@/lib/api';
import type { Event } from '@/types';
import EventCard from '@/components/events/EventCard';
import SectionSkeleton from '@/components/shared/SectionSkeleton';

const CATS = ['All', 'Music', 'Art', 'Food', 'Wellness', 'Sports', 'Culture'];

export default function EventsPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [cat, setCat] = useState('All');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [includePast, setIncludePast] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const LIMIT = 12;

  const fetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, unknown> = { upcoming: !includePast, page, limit: LIMIT };
      if (cat !== 'All') params.category = cat;
      const r = await eventsApi.list(params);
      setEvents(r.data.data ?? []);
      setTotal(r.data.total ?? 0);
    } catch (err: any) {
      console.error('Failed to load events:', err);
      setError(
        err?.response?.data?.detail ||
        err?.message ||
        'Unable to connect to the server. Please verify the backend API is running.'
      );
    } finally {
      setLoading(false);
    }
  }, [cat, page, includePast]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  const pages = Math.ceil(total / LIMIT);

  return (
    <div className="min-h-screen bg-[#FAF8F5]">
      {/* ── Editorial Hero ─────────────────────────────────────────────── */}
      <div className="bg-[#0E0F12] pt-32 pb-16 sm:pb-20 px-6 sm:px-8 border-b border-white/10 relative overflow-hidden">
        <div className="absolute inset-0 opacity-15 pointer-events-none">
          <img
            src="https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=2000&q=80"
            alt=""
            className="w-full h-full object-cover"
          />
        </div>
        <div className="relative z-10 max-w-7xl mx-auto">
          <span className="text-[10px] sm:text-[11px] font-semibold tracking-[0.25em] uppercase text-[#DFBF7A] mb-3 block">
            The Cultural Calendar
          </span>
          <h1 className="font-serif text-4xl sm:text-6xl font-light text-white leading-tight">
            Curated Gatherings &amp; Festivals
          </h1>
          <p className="text-white/60 text-sm sm:text-base font-light mt-3 max-w-2xl leading-relaxed">
            Experience the rich heritage of Nepal through symphonic concerts, culinary galas, traditional arts, and vibrant community festivals.
          </p>
          {total > 0 && (
            <p className="text-[#C5A059] text-xs uppercase tracking-widest mt-4 font-medium">
              {total} {includePast ? 'Celebrations Found' : total === 1 ? 'Upcoming Event' : 'Upcoming Celebrations Scheduled'}
            </p>
          )}
        </div>
      </div>

      {/* ── Content & Categories ─────────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-6 sm:px-8 py-12 sm:py-16">
        {/* Category Filters & Timing Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-8 mb-10 border-b border-[#E6E1D8]">
          <div className="flex flex-wrap items-center gap-2">
            {CATS.map((c) => (
              <button
                key={c}
                onClick={() => { setCat(c); setPage(1); }}
                className={`px-4 py-2 text-xs uppercase tracking-[0.14em] font-medium transition-all duration-200 rounded-[2px] border ${
                  cat === c
                    ? 'bg-[#0E0F12] text-[#C5A059] border-[#0E0F12]'
                    : 'bg-white text-stone-600 border-[#E6E1D8] hover:border-[#181716] hover:text-[#181716]'
                }`}
              >
                {c === 'All' ? 'All Gatherings' : c}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              onClick={() => { setIncludePast(!includePast); setPage(1); }}
              className={`px-3 py-1.5 text-[11px] uppercase tracking-wider rounded-[2px] border transition-colors ${
                includePast
                  ? 'bg-amber-900/10 text-amber-900 border-amber-900/30 font-medium'
                  : 'bg-white text-stone-500 border-[#E6E1D8] hover:text-stone-800'
              }`}
            >
              {includePast ? 'Showing All (incl. Past)' : 'Upcoming Only'}
            </button>
          </div>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="mb-8 p-6 bg-red-50/70 border border-red-200 text-center rounded-[2px]">
            <p className="font-serif text-xl text-red-900 mb-1">Connection Issue</p>
            <p className="text-xs text-red-700 max-w-lg mx-auto mb-4">{error}</p>
            <button
              onClick={() => fetch()}
              className="px-4 py-2 bg-red-900 text-white text-xs uppercase tracking-wider rounded-[2px] hover:bg-red-800 transition-colors"
            >
              Retry Connection
            </button>
          </div>
        )}

        {/* Events Grid */}
        {loading ? (
          <SectionSkeleton count={6} variant="event" />
        ) : events.length === 0 ? (
          <div className="text-center py-24 bg-white border border-[#E6E1D8] rounded-[2px]">
            <p className="font-serif text-3xl text-stone-400 font-light mb-2">
              {includePast ? 'No celebrations found in this genre' : 'No upcoming celebrations in this genre'}
            </p>
            <p className="text-xs text-stone-500 font-light mb-6">
              {includePast
                ? 'Check back soon for newly published seasonal calendar dates'
                : 'Browse past celebrations or reset category filters to view all listings'}
            </p>
            <div className="flex items-center justify-center gap-3">
              {cat !== 'All' && (
                <button
                  onClick={() => { setCat('All'); setPage(1); }}
                  className="btn-resort-outline"
                >
                  All Genres
                </button>
              )}
              {!includePast && (
                <button
                  onClick={() => { setIncludePast(true); setPage(1); }}
                  className="btn-resort-outline"
                >
                  View All Celebrations
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {events.map((e, i) => (
              <motion.div
                key={e.id}
                className="h-full"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04, duration: 0.5 }}
              >
                <EventCard event={e} />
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
