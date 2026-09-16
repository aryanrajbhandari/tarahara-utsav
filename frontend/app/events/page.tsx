'use client';

import { useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { eventsApi } from '@/lib/api';
import type { Event } from '@/types';
import EventCard from '@/components/events/EventCard';
import SectionSkeleton from '@/components/shared/SectionSkeleton';

const CATS = ['All', 'Music', 'Art', 'Food', 'Wellness', 'Sports', 'Culture'];

export default function EventsPage() {
  const [events,  setEvents]  = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [cat,     setCat]     = useState('All');
  const [page,    setPage]    = useState(1);
  const [total,   setTotal]   = useState(0);
  const LIMIT = 10;

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, unknown> = { upcoming: true, page, limit: LIMIT };
      if (cat !== 'All') params.category = cat;
      const r = await eventsApi.list(params);
      setEvents(r.data.data ?? []);
      setTotal(r.data.total ?? 0);
    } finally { setLoading(false); }
  }, [cat, page]);

  useEffect(() => { fetch(); }, [fetch]);

  const pages = Math.ceil(total / LIMIT);

  return (
    <>
      <div className="bg-stone-900 pt-20 pb-10 px-6">
        <div className="max-w-7xl mx-auto">
          <p className="text-[11px] font-semibold tracking-[3px] uppercase text-amber-400 mb-3">Events & Experiences</p>
          <h1 className="font-serif text-5xl font-light text-white">Unforgettable moments</h1>
          {total > 0 && <p className="text-white/40 text-sm mt-2">{total} upcoming events</p>}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-10">
        {/* Category filters */}
        <div className="flex flex-wrap gap-2 mb-8">
          {CATS.map((c) => (
            <button key={c} onClick={() => { setCat(c); setPage(1); }}
              className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-all ${
                cat === c
                  ? 'bg-stone-900 text-amber-400 border-stone-900'
                  : 'bg-white text-stone-500 border-stone-200 hover:border-stone-400'
              }`}>
              {c}
            </button>
          ))}
        </div>

        {loading ? (
          <SectionSkeleton count={5} variant="event" />
        ) : events.length === 0 ? (
          <div className="text-center py-20 text-stone-400">
            <p className="text-4xl mb-4">🎟</p>
            <p className="font-serif text-lg">No events found</p>
            <p className="text-sm mt-1">Check back soon</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
            {events.map((e, i) => (
              <motion.div key={e.id} className="h-full" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <EventCard event={e} />
              </motion.div>
            ))}
          </div>
        )}

        {pages > 1 && (
          <div className="flex justify-center gap-2 mt-10">
            <button disabled={page === 1} onClick={() => setPage(p => p - 1)}
              className="px-4 py-2 rounded-lg border text-sm disabled:opacity-40 hover:bg-stone-50">← Prev</button>
            {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
              <button key={p} onClick={() => setPage(p)}
                className={`w-9 h-9 rounded-lg text-sm font-medium ${p === page ? 'bg-stone-900 text-amber-400' : 'border hover:bg-stone-50'}`}>
                {p}
              </button>
            ))}
            <button disabled={page === pages} onClick={() => setPage(p => p + 1)}
              className="px-4 py-2 rounded-lg border text-sm disabled:opacity-40 hover:bg-stone-50">Next →</button>
          </div>
        )}
      </div>
    </>
  );
}
