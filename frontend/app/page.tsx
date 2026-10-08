'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { palacesApi, eventsApi, productsApi, votingApi, bannersApi } from '@/lib/api';
import type { PartyPalace, Event, Product, HeroBanner } from '@/types';
import { PartyPalaceCard } from '@/components/hotels/HotelCard';
import EventCard from '@/components/events/EventCard';
import ProductCard from '@/components/shop/ProductCard';
import SearchBox from '@/components/shared/SearchBox';
import SectionSkeleton from '@/components/shared/SectionSkeleton';

const DEFAULT_BANNERS: HeroBanner[] = [
  {
    id: 'default-1',
    image_url: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=2400&q=80',
    title: 'Discover. Shop. Celebrate.',
    eyebrow: "Nepal's Digital Marketplace & Experience Hub",
    subtitle: 'Everything happening across Nepal — from events and party palaces to local products and community voting.',
    priority: 1,
    is_active: true,
  },
  {
    id: 'default-2',
    image_url: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=2400&q=80',
    title: 'Discover. Shop. Celebrate.',
    eyebrow: "Nepal's Digital Marketplace & Experience Hub",
    subtitle: 'Everything happening across Nepal — from events and party palaces to local products and community voting.',
    priority: 2,
    is_active: true,
  },
  {
    id: 'default-3',
    image_url: 'https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?auto=format&fit=crop&w=2400&q=80',
    title: 'Discover. Shop. Celebrate.',
    eyebrow: "Nepal's Digital Marketplace & Experience Hub",
    subtitle: 'Everything happening across Nepal — from events and party palaces to local products and community voting.',
    priority: 3,
    is_active: true,
  },
];

const stats = [
  { value: '120+', label: 'Monthly Events' },
  { value: '45+', label: 'Party Palaces & Venues' },
  { value: '1,500+', label: 'Artisan Products' },
  { value: '25,000+', label: 'Community Votes' },
];

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.08, duration: 0.5, ease: [0.16, 1, 0.3, 1] },
  }),
};

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [venues, setVenues] = useState<PartyPalace[]>([]);
  const [loading, setLoading] = useState(true);

  // Hero Banners Carousel State
  const [heroBanners, setHeroBanners] = useState<HeroBanner[]>([]);
  const [bannerInterval, setBannerInterval] = useState<number>(5);
  const [currentBannerIndex, setCurrentBannerIndex] = useState<number>(0);
  const [isBannerHovered, setIsBannerHovered] = useState<boolean>(false);

  useEffect(() => {
    Promise.all([
      productsApi.list({ featured: true, limit: 4 }),
      votingApi.list({ is_active: true }),
      eventsApi.list({ upcoming: true, limit: 3 }),
      palacesApi.list({ featured: true, limit: 4 }),
      bannersApi.list().catch(() => null),
    ])
      .then(([p, v, e, h, b]) => {
        setProducts(p.data.data ?? []);
        setCampaigns((v.data ?? []).slice(0, 3));
        setEvents(e.data.data ?? []);
        setVenues(h.data.data ?? []);
        if (b?.data?.banners && b.data.banners.length > 0) {
          setHeroBanners(b.data.banners);
        }
        if (b?.data?.interval) {
          setBannerInterval(b.data.interval);
        }
      })
      .catch((err) => {
        console.error('Failed to load homepage resources', err);
      })
      .finally(() => setLoading(false));
  }, []);

  // Determine active slide banners
  const bannerList = heroBanners.length > 0 ? heroBanners : DEFAULT_BANNERS;
  const currentBanner = bannerList[currentBannerIndex % bannerList.length];

  // Automatic slide rotation
  useEffect(() => {
    if (isBannerHovered || bannerList.length <= 1) return;
    const intervalMs = Math.max(2, bannerInterval) * 1000;
    const timer = setInterval(() => {
      setCurrentBannerIndex((prev) => (prev + 1) % bannerList.length);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [isBannerHovered, bannerList.length, bannerInterval]);

  return (
    <>
      {/* ── 1. Hero: Discover. Shop. Celebrate. ─────────────────────────── */}
      <section
        onMouseEnter={() => setIsBannerHovered(true)}
        onMouseLeave={() => setIsBannerHovered(false)}
        className="relative min-h-[85vh] flex flex-col justify-between bg-[#0E0F12] pt-32 pb-16 overflow-hidden"
      >
        {/* Sliding Celebration / Event Backdrop */}
        <div className="absolute inset-0 z-0">
          <AnimatePresence mode="sync">
            <motion.div
              key={currentBanner?.id || currentBanner?._id || currentBannerIndex}
              initial={{ opacity: 0, scale: 1.05 }}
              animate={{ opacity: 0.38, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0"
            >
              <img
                src={currentBanner?.image_url}
                alt={currentBanner?.title || 'Krazy Nepal Platform'}
                className="w-full h-full object-cover"
              />
            </motion.div>
          </AnimatePresence>
          <div className="absolute inset-0 bg-gradient-to-b from-[#0E0F12]/80 via-[#0E0F12]/50 to-[#0E0F12]" />
        </div>

        <div className="relative z-10 max-w-5xl mx-auto px-6 text-center my-auto w-full">
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <span className="text-[10px] sm:text-xs font-semibold tracking-[0.28em] uppercase text-[#DFBF7A] mb-3 inline-block">
              {currentBanner?.eyebrow || "Nepal's Digital Marketplace & Experience Hub"}
            </span>
          </motion.div>

          <motion.h1
            key={`title-${currentBanner?.id || currentBanner?._id || currentBannerIndex}`}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="font-serif text-4xl sm:text-6xl md:text-7xl font-light text-white tracking-tight leading-[1.08] mb-5 max-w-4xl mx-auto"
          >
            {currentBanner?.title || "Discover. Shop. Celebrate."}
          </motion.h1>

          <motion.p
            key={`subtitle-${currentBanner?.id || currentBanner?._id || currentBannerIndex}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.7 }}
            className="text-white/75 text-sm sm:text-base md:text-lg max-w-2xl mx-auto mb-8 font-light leading-relaxed"
          >
            {currentBanner?.subtitle ||
              "Everything happening across Nepal — from events and party palaces to local products and community voting."}
          </motion.p>

          {/* Direct Category Action Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.6 }}
            className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 mb-10"
          >
            {currentBanner?.cta_text && currentBanner?.cta_link ? (
              <Link href={currentBanner.cta_link} className="btn-resort-primary shadow-lg shadow-amber-900/20">
                {currentBanner.cta_text}
              </Link>
            ) : (
              <Link href="/events" className="btn-resort-primary">
                Explore Events →
              </Link>
            )}
            <Link href="/hotels" className="btn-resort-outline-white">
              Find a Party Palace
            </Link>
            <Link href="/voting" className="btn-resort-gold">
              Vote in Contests
            </Link>
          </motion.div>

          {/* Search Console */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.7 }}
          >
            <SearchBox />
          </motion.div>

          {/* Slide Indicator Dots */}
          {bannerList.length > 1 && (
            <div className="flex items-center justify-center gap-2 mt-8">
              {bannerList.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrentBannerIndex(i)}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    i === (currentBannerIndex % bannerList.length)
                      ? 'w-7 bg-[#DFBF7A]'
                      : 'w-2 bg-white/30 hover:bg-white/60'
                  }`}
                  aria-label={`Slide ${i + 1}`}
                />
              ))}
            </div>
          )}
        </div>

        {/* Milestone Stats Divider */}
        <div className="relative z-10 mt-12 border-t border-white/10 pt-8">
          <div className="max-w-7xl mx-auto px-6 grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-0 md:divide-x divide-white/10">
            {stats.map((s, i) => (
              <motion.div
                key={s.label}
                custom={i}
                variants={fadeUp}
                initial="hidden"
                animate="visible"
                className="text-center px-4"
              >
                <p className="font-serif text-2xl sm:text-3xl lg:text-4xl font-light text-[#C5A059] tracking-tight">
                  {s.value}
                </p>
                <p className="text-white/50 text-[10px] sm:text-xs tracking-[0.16em] uppercase mt-1 font-light">
                  {s.label}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 2. Featured / Shop: Local Products (4-column grid) ───────────── */}
      <section className="py-20 sm:py-28 max-w-7xl mx-auto px-6 sm:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 pb-6 border-b border-[#E6E1D8]">
          <div className="max-w-xl">
            <span className="editorial-pretitle">The Local Marketplace</span>
            <h2 className="editorial-title">
              Featured Products &amp; Boutique
            </h2>
            <p className="text-stone-500 text-sm font-light mt-2 leading-relaxed">
              Discover artisan crafts, Himalayan teas, and authentic local goods curated directly from local shops across Nepal.
            </p>
          </div>
          <Link
            href="/shop"
            className="mt-4 md:mt-0 text-xs font-semibold uppercase tracking-[0.18em] text-[#8A1F2D] hover:text-[#711723] transition-colors flex items-center gap-1.5 shrink-0"
          >
            <span>View All Products</span>
            <span>→</span>
          </Link>
        </div>

        {loading ? (
          <SectionSkeleton count={4} />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 lg:gap-8">
            {products.map((p, i) => (
              <motion.div
                key={p.id}
                custom={i}
                variants={fadeUp}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
              >
                <ProductCard product={p} index={i} />
              </motion.div>
            ))}
          </div>
        )}
      </section>

      {/* ── 3. Community Voting Campaigns ───────────────────────────────── */}
      <section className="bg-[#FAF8F5] py-20 sm:py-28 border-y border-[#E6E1D8]">
        <div className="max-w-7xl mx-auto px-6 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 pb-6 border-b border-[#E6E1D8]">
            <div className="max-w-xl">
              <span className="editorial-pretitle">Community Awards &amp; Honors</span>
              <h2 className="editorial-title">
                Active Community Voting
              </h2>
              <p className="text-stone-500 text-sm font-light mt-2 leading-relaxed">
                Have your say in ongoing talent searches, cultural ambassador ballots, and festival competitions.
              </p>
            </div>
            <Link
              href="/voting"
              className="mt-4 md:mt-0 text-xs font-semibold uppercase tracking-[0.18em] text-[#8A1F2D] hover:text-[#711723] transition-colors flex items-center gap-1.5 shrink-0"
            >
              <span>View All Ballots</span>
              <span>→</span>
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="bg-white border border-[#E6E1D8] h-64 rounded-[2px] animate-pulse" />
              ))}
            </div>
          ) : campaigns.length === 0 ? (
            <div className="text-center py-16 bg-white border border-[#E6E1D8] rounded-[2px]">
              <p className="font-serif text-2xl text-stone-400 font-light mb-1">No active voting campaigns at this moment</p>
              <p className="text-xs text-stone-500 font-light">Stay tuned for new festival awards and talent ballots</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
              {campaigns.map((c, i) => (
                <motion.div
                  key={c.id || c._id}
                  custom={i}
                  variants={fadeUp}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true }}
                >
                  <Link href={`/voting/${c.slug}`} className="block h-full group">
                    <article className="bg-white border border-[#E6E1D8] hover:border-[#C5A059]/70 transition-all duration-300 rounded-[2px] overflow-hidden flex flex-col h-full shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-[0_15px_30px_rgba(0,0,0,0.08)]">
                      <div className="aspect-[16/10] overflow-hidden relative bg-stone-900">
                        {c.cover_image ? (
                          <img
                            src={c.cover_image}
                            alt={c.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-4xl text-white/20">
                            🗳️
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                        <div className="absolute top-3 left-3 bg-[#8A1F2D] text-white text-[9px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-[1px]">
                          Official Ballot
                        </div>
                      </div>

                      <div className="p-5 flex-1 flex flex-col justify-between">
                        <div>
                          <span className="text-[10px] tracking-[0.2em] uppercase text-[#A07840] font-medium block mb-1">
                            Community Vote
                          </span>
                          <h3 className="font-serif text-lg sm:text-xl font-normal text-[#181716] group-hover:text-[#8A1F2D] transition-colors mb-1.5">
                            {c.title}
                          </h3>
                          <p className="text-stone-500 text-xs font-light line-clamp-2 leading-relaxed mb-4">
                            {c.description}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-[#F0ECE4] flex items-center justify-between mt-auto">
                          <span className="text-[10px] uppercase tracking-wider text-stone-400 font-light">
                            Closes: {new Date(c.end_datetime).toLocaleDateString()}
                          </span>
                          <span className="text-[11px] font-semibold tracking-wider uppercase text-[#8A1F2D] flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                            <span>Vote Now</span>
                            <span>→</span>
                          </span>
                        </div>
                      </div>
                    </article>
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── 4. Upcoming Events ───────────────────────────────────────────── */}
      <section className="py-20 sm:py-28 max-w-7xl mx-auto px-6 sm:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 pb-6 border-b border-[#E6E1D8]">
          <div className="max-w-xl">
            <span className="editorial-pretitle">Festivals &amp; Celebrations</span>
            <h2 className="editorial-title">
              Upcoming Events Across Nepal
            </h2>
            <p className="text-stone-500 text-sm font-light mt-2 leading-relaxed">
              Live music concerts, cultural festivals, sports meets, and regional celebrations with digital QR ticketing.
            </p>
          </div>
          <Link
            href="/events"
            className="mt-4 md:mt-0 text-xs font-semibold uppercase tracking-[0.18em] text-[#8A1F2D] hover:text-[#711723] transition-colors flex items-center gap-1.5 shrink-0"
          >
            <span>View All Events</span>
            <span>→</span>
          </Link>
        </div>

        {loading ? (
          <SectionSkeleton count={3} variant="event" />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {events.map((e, i) => (
              <motion.div
                key={e.id}
                custom={i}
                variants={fadeUp}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
              >
                <EventCard event={e} />
              </motion.div>
            ))}
          </div>
        )}
      </section>

      {/* ── 5. Party Palaces & Event Venues ──────────────────────────────── */}
      <section className="bg-white py-20 sm:py-28 border-t border-[#E6E1D8]">
        <div className="max-w-7xl mx-auto px-6 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 pb-6 border-b border-[#E6E1D8]">
            <div className="max-w-xl">
              <span className="editorial-pretitle">Celebration Spaces</span>
              <h2 className="editorial-title">
                Party Palaces &amp; Banquet Venues
              </h2>
              <p className="text-stone-500 text-sm font-light mt-2 leading-relaxed">
                Book the perfect party palace, banquet hall, or celebration lawn across Nepal for weddings, receptions, and community gatherings.
              </p>
            </div>
            <Link
              href="/hotels"
              className="mt-4 md:mt-0 text-xs font-semibold uppercase tracking-[0.18em] text-[#8A1F2D] hover:text-[#711723] transition-colors flex items-center gap-1.5 shrink-0"
            >
              <span>Explore All Venues</span>
              <span>→</span>
            </Link>
          </div>

          {loading ? (
            <SectionSkeleton count={4} />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
              {venues.map((v, i) => (
                <motion.div
                  key={v.id}
                  custom={i}
                  variants={fadeUp}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true }}
                >
                  <PartyPalaceCard hotel={v} />
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── 6. Business Partnership Call to Action ──────────────────────── */}
      <section className="bg-[#0E0F12] py-20 sm:py-28 text-center px-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(197,160,89,0.12)_0%,transparent_60%)] pointer-events-none" />

        <div className="relative z-10 max-w-3xl mx-auto">
          <span className="text-[10px] sm:text-xs font-semibold tracking-[0.28em] uppercase text-[#DFBF7A] mb-3 block">
            Partner With Krazy Nepal
          </span>
          <h2 className="font-serif text-3xl sm:text-5xl font-light text-white mb-6 leading-tight">
            Host your venue, organize events, or sell your products
          </h2>
          <p className="text-white/60 text-sm sm:text-base font-light mb-10 max-w-xl mx-auto leading-relaxed">
            Join the premier digital platform connecting organizers, party palaces, and artisan businesses directly with customers across Eastern Nepal.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/register" className="btn-resort-primary">
              Register as Partner / Owner →
            </Link>
            <Link href="/contact" className="btn-resort-outline-white">
              Contact Platform Team
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
