'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { hotelsApi, eventsApi, productsApi } from '@/lib/api';
import type { Hotel, Event, Product } from '@/types';
import HotelCard from '@/components/hotels/HotelCard';
import EventCard from '@/components/events/EventCard';
import ProductCard from '@/components/shop/ProductCard';
import SearchBox from '@/components/shared/SearchBox';
import SectionSkeleton from '@/components/shared/SectionSkeleton';

const stats = [
  { value: '340+', label: 'Properties' },
  { value: '120+', label: 'Events monthly' },
  { value: '2,000+', label: 'Products' },
  { value: '18,000+', label: 'Happy guests' },
];

const fadeUp = {
  hidden:  { opacity: 0, y: 24 },
  visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.12, duration: 0.5, ease: 'easeOut' } }),
};

export default function HomePage() {
  const [hotels,   setHotels]   = useState<Hotel[]>([]);
  const [events,   setEvents]   = useState<Event[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading,  setLoading]  = useState(true);

  useEffect(() => {
    Promise.all([
      hotelsApi.list({ featured: true, limit: 4 }),
      eventsApi.list({ upcoming: true, limit: 3 }),
      productsApi.list({ featured: true, limit: 4 }),
    ]).then(([h, e, p]) => {
      setHotels(h.data.data);
      setEvents(e.data.data);
      setProducts(p.data.data);
    }).finally(() => setLoading(false));
  }, []);

  return (
    <>
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="relative bg-stone-900 pt-12 pb-16 sm:pt-20 sm:pb-28 overflow-hidden">
        {/* Ambient glow */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(201,169,110,0.08)_0%,transparent_70%)]" />

        <div className="relative max-w-5xl mx-auto px-6 text-center">
          <motion.p
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}
            className="text-[10px] sm:text-xs font-semibold tracking-[4px] uppercase text-amber-400 mb-3 sm:mb-5"
          >
            Premium Stays · Events · Shopping
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.6 }}
            className="font-serif text-4xl sm:text-6xl md:text-7xl font-light text-white leading-tight mb-4 sm:mb-5"
          >
            Your world,{' '}
            <em className="italic text-amber-400 not-italic">curated</em>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 }}
            className="text-white/50 text-xs sm:text-base max-w-md mx-auto mb-8 sm:mb-12 leading-relaxed"
          >
            Discover extraordinary stays, unforgettable events, and premium products — all in one elegant platform.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }}
          >
            <SearchBox />
          </motion.div>
        </div>

        {/* ── Stats bar ──────────────────────────────────────────────────── */}
        <div className="relative mt-8 sm:mt-16 border-t border-white/5">
          <div className="max-w-5xl mx-auto px-6 grid grid-cols-2 md:grid-cols-4 gap-y-4 md:gap-y-0 md:divide-x divide-white/5">
            {stats.map((s, i) => (
              <motion.div
                key={s.label}
                custom={i} variants={fadeUp} initial="hidden" animate="visible"
                className="text-center py-4 px-2 sm:py-6 sm:px-4"
              >
                <p className="font-serif text-2xl sm:text-3xl font-light text-amber-400">{s.value}</p>
                <p className="text-white/40 text-[10px] sm:text-xs mt-0.5 sm:mt-1 tracking-wide">{s.label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Featured Hotels ───────────────────────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
        <div className="flex justify-between items-baseline mb-6 sm:mb-8">
          <h2 className="font-serif text-2xl sm:text-3xl font-normal">Featured stays</h2>
          <Link href="/hotels" className="text-xs font-semibold text-amber-600 hover:underline tracking-wide">
            View all →
          </Link>
        </div>
        {loading
          ? <SectionSkeleton count={4} />
          : <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
              {hotels.map((h, i) => (
                <motion.div key={h.id} custom={i} variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }}>
                  <HotelCard hotel={h} />
                </motion.div>
              ))}
            </div>
        }
      </section>

      {/* ── Upcoming Events ───────────────────────────────────────────────── */}
      <section className="bg-white py-10 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex justify-between items-baseline mb-6 sm:mb-8">
            <h2 className="font-serif text-2xl sm:text-3xl font-normal">Upcoming events</h2>
            <Link href="/events" className="text-xs font-semibold text-amber-600 hover:underline tracking-wide">
              View all →
            </Link>
          </div>
          {loading
            ? <SectionSkeleton count={3} variant="event" />
            : <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
                {events.map((e, i) => (
                  <motion.div key={e.id} className="h-full" custom={i} variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }}>
                    <EventCard event={e} />
                  </motion.div>
                ))}
              </div>
          }
        </div>
      </section>

      {/* ── Shop Preview ──────────────────────────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
        <div className="flex justify-between items-baseline mb-6 sm:mb-8">
          <h2 className="font-serif text-2xl sm:text-3xl font-normal">From the shop</h2>
          <Link href="/shop" className="text-xs font-semibold text-amber-600 hover:underline tracking-wide">
            View all →
          </Link>
        </div>
        {loading
          ? <SectionSkeleton count={4} />
          : <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
              {products.map((p, i) => (
                <motion.div key={p.id} custom={i} variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }}>
                  <ProductCard product={p} />
                </motion.div>
              ))}
            </div>
        }
      </section>

      {/* ── CTA Banner ───────────────────────────────────────────────────── */}
      <section className="bg-stone-900 py-16 sm:py-20 text-center px-4">
        <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }}>
          <p className="text-[10px] sm:text-xs font-semibold tracking-[3px] uppercase text-amber-400 mb-3 sm:mb-4">Join TaraHarAutsav</p>
          <h2 className="font-serif text-2xl sm:text-4xl font-light text-white mb-6">Ready for your next experience?</h2>
          <div className="flex gap-3 sm:gap-4 justify-center">
            <Link
              href="/hotels"
              className="bg-amber-400 text-stone-900 font-semibold text-xs sm:text-sm px-5 py-2.5 sm:px-7 sm:py-3 rounded-xl hover:bg-amber-300 transition-colors"
            >
              Browse stays
            </Link>
            <Link
              href="/events"
              className="border border-white/20 text-white font-semibold text-xs sm:text-sm px-5 py-2.5 sm:px-7 sm:py-3 rounded-xl hover:border-amber-400/50 hover:text-amber-400 transition-colors"
            >
              Explore events
            </Link>
          </div>
        </motion.div>
      </section>
    </>
  );
}
