'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { palacesApi, eventsApi, productsApi, votingApi, bannersApi } from '@/lib/api';
import type { PartyPalace, Event, Product, HeroBanner, CarouselSlide } from '@/types';
import { PartyPalaceCard } from '@/components/hotels/HotelCard';
import EventCard from '@/components/events/EventCard';
import ProductCard from '@/components/shop/ProductCard';
import SearchBox from '@/components/shared/SearchBox';
import TopBillboardAd from '@/components/ads/TopBillboardAd';
import SectionSkeleton from '@/components/shared/SectionSkeleton';
import EventBannerCountdown from '@/components/events/EventBannerCountdown';
import PartnerInquiryModal from '@/components/shared/PartnerInquiryModal';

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
  const [partnerModalOpen, setPartnerModalOpen] = useState(false);

  // Hero Banners Carousel State
  const [heroBanners, setHeroBanners] = useState<HeroBanner[]>([]);
  const [bannerInterval, setBannerInterval] = useState<number>(5);
  const [currentBannerIndex, setCurrentBannerIndex] = useState<number>(0);
  const [isBannerHovered, setIsBannerHovered] = useState<boolean>(false);

  useEffect(() => {
    const fetchEvents = async () => {
      try {
        const res = await eventsApi.list({ upcoming: true, limit: 6 });
        const list = res.data.data ?? [];
        if (list.length > 0) return list;
        // Fallback to latest events if no future events are scheduled yet
        const allRes = await eventsApi.list({ limit: 6, upcoming: false });
        return allRes.data.data ?? [];
      } catch {
        return [];
      }
    };

    Promise.all([
      productsApi.list({ featured: true, limit: 4 }),
      votingApi.list({ is_active: true }),
      fetchEvents(),
      palacesApi.list({ featured: true, limit: 4 }),
      bannersApi.list().catch(() => null),
    ])
      .then(([p, v, eList, h, b]) => {
        setProducts(p.data.data ?? []);
        setCampaigns((v.data ?? []).slice(0, 3));
        setEvents(eList);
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

  // Build composite banner list combining hero banners & listed events
  const bannerList: CarouselSlide[] = useMemo(() => {
    // Convert listed events into slides
    const eventSlides: CarouselSlide[] = events
      .filter((e) => e.is_active !== false)
      .map((e) => ({
        id: `event-${e.id || (e as any)._id}`,
        _id: e.id || (e as any)._id,
        title: e.title,
        subtitle: e.description
          ? (e.description.length > 140 ? `${e.description.slice(0, 140).trim()}...` : e.description)
          : undefined,
        eyebrow: `Upcoming Event • ${e.category || 'Celebration'}${e.venue ? ` • ${e.venue}` : ''}`,
        image_url:
          e.cover_image ||
          (e.images && e.images[0]) ||
          'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=2400&q=80',
        cta_text: 'Book Tickets Now',
        cta_link: `/events/${e.slug || e.id}`,
        is_event: true,
        event_id: e.id || (e as any)._id,
        event_slug: e.slug,
        event_start_datetime: e.start_datetime,
        event_end_datetime: e.end_datetime,
        event_venue: e.venue,
        event_category: e.category,
      }));

    if (heroBanners.length > 0) {
      // Map custom hero banners, checking if any link to an event
      const customSlides: CarouselSlide[] = heroBanners.map((hb) => {
        const matched = events.find(
          (ev) =>
            (hb.event_id && (ev.id === hb.event_id || (ev as any)._id === hb.event_id)) ||
            (hb.cta_link && ev.slug && hb.cta_link.includes(ev.slug))
        );
        return {
          id: hb.id || hb._id || `banner-${Math.random()}`,
          _id: hb.id || hb._id,
          title: hb.title || matched?.title || 'Discover. Shop. Celebrate.',
          subtitle: hb.subtitle || matched?.description,
          eyebrow: hb.eyebrow || (matched ? `Upcoming Event • ${matched.category}` : undefined),
          image_url: hb.image_url,
          mobile_image_url: hb.mobile_image_url,
          cta_text: hb.cta_text || (matched ? 'Book Tickets Now' : undefined),
          cta_link: hb.cta_link || (matched ? `/events/${matched.slug}` : undefined),
          priority: hb.priority,
          is_active: hb.is_active,
          is_event: Boolean(hb.event_id || hb.event_date || matched),
          event_id: hb.event_id || matched?.id,
          event_slug: hb.event_slug || matched?.slug,
          event_start_datetime: hb.event_date || matched?.start_datetime,
          event_end_datetime: matched?.end_datetime,
          event_venue: matched?.venue,
          event_category: matched?.category,
        };
      });

      // Append any listed events not already represented in custom banners
      const existingEventKeys = new Set<string>();
      customSlides.forEach((s) => {
        if (s.event_id) existingEventKeys.add(s.event_id);
        if (s.event_slug) existingEventKeys.add(s.event_slug);
      });
      const remainingEvents = eventSlides.filter(
        (es) =>
          (!es.event_slug || !existingEventKeys.has(es.event_slug)) &&
          (!es.event_id || !existingEventKeys.has(es.event_id))
      );

      return [...customSlides, ...remainingEvents];
    }

    // Default banners fallback: Brand banner first, then listed events
    if (eventSlides.length > 0) {
      return [
        {
          id: DEFAULT_BANNERS[0].id || 'default-1',
          title: DEFAULT_BANNERS[0].title || 'Discover. Shop. Celebrate.',
          eyebrow: DEFAULT_BANNERS[0].eyebrow,
          subtitle: DEFAULT_BANNERS[0].subtitle,
          image_url: DEFAULT_BANNERS[0].image_url,
          priority: 1,
          is_active: true,
          is_event: false,
        },
        ...eventSlides,
      ];
    }

    return DEFAULT_BANNERS.map((b) => ({
      ...b,
      id: b.id || 'default',
      title: b.title || 'Discover. Shop. Celebrate.',
      is_event: false,
    }));
  }, [heroBanners, events]);

  const currentBanner = bannerList[currentBannerIndex % Math.max(1, bannerList.length)] || bannerList[0];

  const eventDateInfo = useMemo(() => {
    if (!currentBanner?.event_start_datetime) return null;
    try {
      const dt = new Date(currentBanner.event_start_datetime);
      if (isNaN(dt.getTime())) return null;
      const dateStr = dt.toLocaleDateString('en-US', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });
      const timeStr = dt.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
      return {
        date: dateStr,
        time: `${timeStr} Onwards`,
        venue: currentBanner.event_venue || '',
      };
    } catch {
      return null;
    }
  }, [currentBanner?.event_start_datetime, currentBanner?.event_venue]);

  // Automatic slide rotation (pauses on hover and when tab is in background)
  useEffect(() => {
    if (isBannerHovered || bannerList.length <= 1) return;
    const intervalMs = Math.max(2, bannerInterval) * 1000;
    let timer: NodeJS.Timeout;

    const startTimer = () => {
      clearInterval(timer);
      if (!document.hidden) {
        timer = setInterval(() => {
          setCurrentBannerIndex((prev) => (prev + 1) % bannerList.length);
        }, intervalMs);
      }
    };

    startTimer();

    const handleVisibility = () => {
      if (document.hidden) {
        clearInterval(timer);
      } else {
        startTimer();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isBannerHovered, bannerList.length, bannerInterval]);

  return (
    <>
      {/* ── 1. Hero: Discover. Shop. Celebrate. ─────────────────────────── */}
      <section
        onMouseEnter={() => setIsBannerHovered(true)}
        onMouseLeave={() => setIsBannerHovered(false)}
        className="group relative min-h-[75vh] sm:min-h-[85vh] flex flex-col justify-between bg-[#0E0F12] pt-24 sm:pt-32 pb-8 sm:pb-14 overflow-hidden"
      >
        {/* Sliding Celebration / Event Backdrop */}
        <div className="absolute inset-0 z-0">
          <AnimatePresence mode="sync">
            <motion.div
              key={currentBanner?.id || currentBannerIndex}
              initial={{ opacity: 0, scale: 1.05 }}
              animate={{ opacity: 0.38, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0"
            >
              {/* Desktop Cinematic Backdrop */}
              <img
                src={currentBanner?.image_url}
                alt={currentBanner?.title || 'Krazy Nepal Platform'}
                className="hidden sm:block w-full h-full object-cover"
              />
              {/* Mobile Ambient Blurred Themed Backdrop (replaces 70% zoom crop with rich ambient illumination) */}
              <img
                src={currentBanner?.mobile_image_url || currentBanner?.image_url}
                alt=""
                aria-hidden="true"
                className="block sm:hidden w-full h-full object-cover blur-2xl opacity-25 scale-125"
              />
            </motion.div>
          </AnimatePresence>
          <div className="absolute inset-0 bg-gradient-to-b from-[#0E0F12]/85 via-[#0E0F12]/50 to-[#0E0F12]" />
        </div>

        {/* Previous / Next Slide Chevron Arrows */}
        {bannerList.length > 1 && (
          <>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setCurrentBannerIndex((prev) => (prev - 1 + bannerList.length) % bannerList.length);
              }}
              className="hidden sm:flex absolute left-4 md:left-8 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-black/40 hover:bg-black/80 border border-white/10 hover:border-[#DFBF7A]/60 text-white/70 hover:text-[#DFBF7A] items-center justify-center backdrop-blur-md transition-all duration-300 opacity-0 group-hover:opacity-100 focus:opacity-100 shadow-xl"
              aria-label="Previous slide"
            >
              <span className="text-xl font-light leading-none -ml-0.5">‹</span>
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setCurrentBannerIndex((prev) => (prev + 1) % bannerList.length);
              }}
              className="hidden sm:flex absolute right-4 md:right-8 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-black/40 hover:bg-black/80 border border-white/10 hover:border-[#DFBF7A]/60 text-white/70 hover:text-[#DFBF7A] items-center justify-center backdrop-blur-md transition-all duration-300 opacity-0 group-hover:opacity-100 focus:opacity-100 shadow-xl"
              aria-label="Next slide"
            >
              <span className="text-xl font-light leading-none -mr-0.5">›</span>
            </button>
          </>
        )}

        {/* Top Discovery Console & Billboard Ad Zone: "अनि यो चै माथि टपमा" & PAID ADVT. */}
        <div className="relative z-20 w-full max-w-5xl mx-auto px-4 sm:px-6 mb-4 sm:mb-8 space-y-3 sm:space-y-4">
          <SearchBox className="w-full" />
          <TopBillboardAd placement="homepage_billboard" />
        </div>

        <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 text-center my-auto w-full">
          {/* Mobile Dedicated Banner Poster Card (Shows 100% of the artwork & artist in natural uncropped aspect ratio) */}
          {currentBanner?.image_url && (
            <motion.div
              key={`poster-${currentBanner?.id || currentBannerIndex}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="block sm:hidden w-full max-w-sm mx-auto mb-4 px-1"
            >
              <Link
                href={currentBanner.cta_link || (currentBanner.is_event && currentBanner.event_slug ? `/events/${currentBanner.event_slug}` : '/events')}
                className="block relative aspect-[16/9] w-full rounded-xl overflow-hidden border border-white/15 bg-black/60 shadow-2xl shadow-black/60 group/card active:scale-[0.99] transition-transform"
              >
                <img
                  src={currentBanner.mobile_image_url || currentBanner.image_url}
                  alt={currentBanner.title || 'Event Artwork'}
                  className="w-full h-full object-cover object-center group-hover/card:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20 pointer-events-none" />

                {/* Event Category Pill on Poster */}
                {currentBanner.is_event && (
                  <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#8A1F2D]/90 backdrop-blur-md border border-[#DFBF7A]/40 text-white shadow-md">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#DFBF7A] animate-ping" />
                    <span className="text-[9px] font-semibold tracking-wider uppercase text-white">
                      {currentBanner.event_category || "Upcoming Event"}
                    </span>
                  </div>
                )}
              </Link>
            </motion.div>
          )}

          {/* Eyebrow Tag (Desktop) */}
          <motion.div
            key={`eyebrow-${currentBanner?.id || currentBannerIndex}`}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="hidden sm:block"
          >
            {currentBanner?.is_event ? (
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#8A1F2D]/85 border border-[#DFBF7A]/40 text-white mb-3 shadow-md">
                <span className="w-1.5 h-1.5 rounded-full bg-[#DFBF7A] animate-ping" />
                <span className="text-[10px] sm:text-xs font-semibold tracking-[0.22em] uppercase text-white">
                  {currentBanner.eyebrow || "Featured Upcoming Event"}
                </span>
              </div>
            ) : (
              <span className="text-[10px] sm:text-xs font-semibold tracking-[0.28em] uppercase text-[#DFBF7A] mb-3 inline-block">
                {currentBanner?.eyebrow || "Nepal's Digital Marketplace & Experience Hub"}
              </span>
            )}
          </motion.div>

          <motion.h1
            key={`title-${currentBanner?.id || currentBannerIndex}`}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="font-serif text-xl sm:text-4xl md:text-5xl lg:text-6xl font-normal sm:font-light text-white tracking-tight leading-[1.18] sm:leading-[1.14] mb-2.5 sm:mb-3 max-w-4xl mx-auto"
          >
            {currentBanner?.title || "Discover. Shop. Celebrate."}
          </motion.h1>

          {/* Khalti-style Event Meta Details (Date, Time, Venue) */}
          {currentBanner?.is_event && eventDateInfo ? (
            <motion.div
              key={`meta-${currentBanner?.id || currentBannerIndex}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6 }}
              className="flex flex-wrap items-center justify-center gap-2 sm:gap-3.5 text-xs sm:text-sm text-white/90 mb-5 sm:mb-6 font-light"
            >
              <span className="inline-flex items-center gap-1.5 bg-white/[0.06] backdrop-blur-sm px-2.5 py-1 rounded-md border border-white/10">
                <span className="text-[#DFBF7A]">📅</span>
                <span>{eventDateInfo.date}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 bg-white/[0.06] backdrop-blur-sm px-2.5 py-1 rounded-md border border-white/10">
                <span className="text-[#DFBF7A]">🕒</span>
                <span>{eventDateInfo.time}</span>
              </span>
              {eventDateInfo.venue && (
                <span className="inline-flex items-center gap-1.5 bg-white/[0.06] backdrop-blur-sm px-2.5 py-1 rounded-md border border-white/10">
                  <span className="text-[#DFBF7A]">📍</span>
                  <span className="truncate max-w-[200px] sm:max-w-none">{eventDateInfo.venue}</span>
                </span>
              )}
            </motion.div>
          ) : (
            <motion.p
              key={`subtitle-${currentBanner?.id || currentBannerIndex}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.7 }}
              className="text-white/80 text-xs sm:text-base md:text-lg max-w-2xl mx-auto mb-5 sm:mb-6 font-light leading-relaxed"
            >
              {currentBanner?.subtitle ||
                "Everything happening across Nepal — from events and party palaces to local products and community voting."}
            </motion.p>
          )}

          {/* Real-time Translucent Countdown Timer for Event Banners */}
          {currentBanner?.is_event && currentBanner?.event_start_datetime && (
            <motion.div
              key={`countdown-${currentBanner?.id || currentBannerIndex}`}
              initial={{ opacity: 0, y: 15, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: 0.15, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="mb-6 sm:mb-8"
            >
              <EventBannerCountdown
                targetDate={currentBanner.event_start_datetime}
                endDate={currentBanner.event_end_datetime}
                venue={currentBanner.event_venue}
              />
            </motion.div>
          )}

          {/* Action Buttons: Khalti-Style 2 Buttons Side-by-Side */}
          <motion.div
            key={`cta-${currentBanner?.id || currentBannerIndex}`}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.6 }}
            className="flex items-center justify-center gap-2.5 sm:gap-4 max-w-xs sm:max-w-sm mx-auto w-full mb-6 sm:mb-8 px-2"
          >
            {currentBanner?.is_event ? (
              <>
                <Link
                  href={currentBanner.cta_link || `/events/${currentBanner.event_slug}`}
                  className="flex-1 inline-flex items-center justify-center py-2.5 sm:py-3 px-3 sm:px-4 rounded-lg border border-[#DFBF7A]/60 hover:border-[#DFBF7A] text-white hover:bg-white/10 text-xs sm:text-sm font-medium tracking-wider uppercase transition-all duration-200"
                >
                  View Details
                </Link>
                <Link
                  href={currentBanner.cta_link || `/events/${currentBanner.event_slug}`}
                  className="flex-1 inline-flex items-center justify-center py-2.5 sm:py-3 px-3 sm:px-4 rounded-lg bg-[#C5A059] hover:bg-[#B38D45] text-[#0E0F12] text-xs sm:text-sm font-semibold tracking-wider uppercase shadow-lg shadow-amber-900/30 transition-all duration-200"
                >
                  {currentBanner.cta_text || 'Buy Ticket'}
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/events"
                  className="flex-1 inline-flex items-center justify-center py-2.5 sm:py-3 px-3 sm:px-4 rounded-lg border border-white/30 hover:border-white text-white hover:bg-white/10 text-xs sm:text-sm font-medium tracking-wider uppercase transition-all duration-200"
                >
                  Explore Events
                </Link>
                <Link
                  href="/hotels"
                  className="flex-1 inline-flex items-center justify-center py-2.5 sm:py-3 px-3 sm:px-4 rounded-lg bg-[#C5A059] hover:bg-[#B38D45] text-[#0E0F12] text-xs sm:text-sm font-semibold tracking-wider uppercase shadow-lg shadow-amber-900/30 transition-all duration-200"
                >
                  Find a Palace
                </Link>
              </>
            )}
          </motion.div>

          {/* Slide Indicator Dots */}
          {bannerList.length > 1 && (
            <div className="flex items-center justify-center gap-1.5 sm:gap-2 mt-2 sm:mt-3">
              {bannerList.map((slide, i) => {
                const isActive = i === (currentBannerIndex % bannerList.length);
                return (
                  <button
                    key={slide.id || i}
                    onClick={() => setCurrentBannerIndex(i)}
                    className={`h-1.5 sm:h-2 rounded-full transition-all duration-300 relative flex items-center justify-center ${
                      isActive
                        ? 'w-6 sm:w-8 bg-[#DFBF7A]'
                        : 'w-1.5 sm:w-2 bg-white/30 hover:bg-white/60'
                    }`}
                    aria-label={`Slide ${i + 1}: ${slide.title}`}
                    title={slide.is_event ? `Event: ${slide.title}` : slide.title}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Milestone Stats Divider: Single line across all viewports */}
        <div className="relative z-10 mt-8 sm:mt-12 border-t border-white/10 pt-6 sm:pt-8">
          <div className="max-w-7xl mx-auto px-2 sm:px-6 grid grid-cols-4 divide-x divide-white/10">
            {stats.map((s, i) => (
              <motion.div
                key={s.label}
                custom={i}
                variants={fadeUp}
                initial="hidden"
                animate="visible"
                className="text-center px-1 sm:px-4"
              >
                <p className="font-serif text-base sm:text-3xl lg:text-4xl font-light text-[#C5A059] tracking-tight whitespace-nowrap">
                  {s.value}
                </p>
                <p className="text-white/50 text-[8px] sm:text-[10px] md:text-xs tracking-[0.1em] sm:tracking-[0.16em] uppercase mt-0.5 sm:mt-1 font-light line-clamp-1">
                  {s.label}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 2. Featured / Shop: Local Products (4-column grid) ───────────── */}
      <section className="py-12 sm:py-20 lg:py-28 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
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
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 lg:gap-8">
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
      <section className="bg-[#FAF8F5] py-12 sm:py-20 lg:py-28 border-y border-[#E6E1D8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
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
      <section className="py-12 sm:py-20 lg:py-28 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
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
      <section className="bg-white py-12 sm:py-20 lg:py-28 border-t border-[#E6E1D8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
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
      <section className="bg-[#0E0F12] py-12 sm:py-20 lg:py-28 text-center px-4 sm:px-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(197,160,89,0.12)_0%,transparent_60%)] pointer-events-none" />

        <div className="relative z-10 max-w-3xl mx-auto">
          <span className="text-[10px] sm:text-xs font-semibold tracking-[0.28em] uppercase text-[#DFBF7A] mb-3 block">
            Partner With Krazy Nepal
          </span>
          <h2 className="font-serif text-3xl sm:text-5xl font-light text-white mb-6 leading-tight">
            Host your celebration venue or organize cultural events
          </h2>
          <p className="text-white/60 text-sm sm:text-base font-light mb-10 max-w-xl mx-auto leading-relaxed">
            Join Nepal&apos;s premier digital platform connecting party palaces and event organizers directly with guests and celebrants across Eastern Nepal.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/register" className="btn-resort-primary">
              Register as Partner / Owner →
            </Link>
            <button
              onClick={() => setPartnerModalOpen(true)}
              className="btn-resort-outline-white cursor-pointer"
            >
              Contact Platform Team
            </button>
          </div>
        </div>
      </section>

      {/* Partner Listing Inquiry Modal */}
      <PartnerInquiryModal
        isOpen={partnerModalOpen}
        onClose={() => setPartnerModalOpen(false)}
      />
    </>
  );
}
