'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { adsApi } from '@/lib/api';
import type { AdCampaign } from '@/types';

interface TopBannerAdCarouselProps {
  placement?: string;
  className?: string;
  onOpenPartnerModal?: () => void;
}

const DEFAULT_PROMO_SLIDES: AdCampaign[] = [
  {
    id: 'default-promo-1',
    _id: 'default-promo-1',
    title: 'Advertise Your Brand, Festival or Venue Here',
    advertiser_name: 'Krazy Nepal Ads',
    placement: 'homepage_billboard',
    description: 'Reach 50,000+ active event-goers, party planners, and community members across Nepal.',
    image_url: 'https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?auto=format&fit=crop&w=1920&q=80',
    badge_label: 'SPONSORED SPOTLIGHT',
    target_url: '',
    cta_text: 'Partner With Us →',
    is_active: true,
    priority: 1,
    start_date: new Date().toISOString(),
    end_date: new Date().toISOString(),
    impressions_count: 0,
    clicks_count: 0,
    leads_count: 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'default-promo-2',
    _id: 'default-promo-2',
    title: 'Grand Party Palaces & Luxury Event Halls',
    advertiser_name: 'Krazy Nepal Venues',
    placement: 'homepage_billboard',
    description: 'Book the premier wedding resorts, banquet halls and celebration spaces with verified pricing.',
    image_url: 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1920&q=80',
    badge_label: 'FEATURED VENUES',
    target_url: '/hotels',
    cta_text: 'Explore Palaces →',
    is_active: true,
    priority: 2,
    start_date: new Date().toISOString(),
    end_date: new Date().toISOString(),
    impressions_count: 0,
    clicks_count: 0,
    leads_count: 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

export default function TopBannerAdCarousel({
  placement = 'homepage_billboard',
  className = '',
  onOpenPartnerModal,
}: TopBannerAdCarouselProps) {
  const [ads, setAds] = useState<AdCampaign[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const recordedImpressions = useRef<Set<string>>(new Set());

  // Fetch active ads from the API
  useEffect(() => {
    let isMounted = true;

    const fetchAds = async () => {
      try {
        const res = await adsApi.list({ placement, limit: 8 });
        const list = (res.data.ads || []).filter((a: AdCampaign) => a.is_active !== false);

        if (list.length > 0) {
          if (isMounted) {
            setAds(list);
            setLoaded(true);
          }
          return;
        }

        // Fallback check for global_topbar ads if none in homepage_billboard
        if (placement === 'homepage_billboard') {
          const fallbackRes = await adsApi.list({ placement: 'global_topbar', limit: 4 });
          const fallbackList = (fallbackRes.data.ads || []).filter((a: AdCampaign) => a.is_active !== false);
          if (fallbackList.length > 0 && isMounted) {
            setAds(fallbackList);
            setLoaded(true);
            return;
          }
        }

        if (isMounted) {
          setAds(DEFAULT_PROMO_SLIDES);
          setLoaded(true);
        }
      } catch (err) {
        console.error('Failed to load top billboard ads:', err);
        if (isMounted) {
          setAds(DEFAULT_PROMO_SLIDES);
          setLoaded(true);
        }
      }
    };

    fetchAds();

    return () => {
      isMounted = false;
    };
  }, [placement]);

  const activeSlides = useMemo(() => {
    return ads.length > 0 ? ads : DEFAULT_PROMO_SLIDES;
  }, [ads]);

  const currentSlide = activeSlides[currentIndex % Math.max(1, activeSlides.length)] || activeSlides[0];

  // Record impression when slide changes
  useEffect(() => {
    if (!currentSlide) return;
    const adId = currentSlide.id ?? (currentSlide as any)._id;
    if (adId && !adId.startsWith('default-') && !recordedImpressions.current.has(adId)) {
      recordedImpressions.current.add(adId);
      adsApi.recordImpression(adId).catch(() => {});
    }
  }, [currentSlide]);

  // Auto-rotation timer (pauses on hover)
  useEffect(() => {
    if (isHovered || activeSlides.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % activeSlides.length);
    }, 6000);

    return () => clearInterval(timer);
  }, [isHovered, activeSlides.length]);

  const handleClick = () => {
    if (!currentSlide) return;
    const adId = currentSlide.id ?? (currentSlide as any)._id;
    if (adId && !adId.startsWith('default-')) {
      adsApi.recordClick(adId).catch(() => {});
    }

    if (currentSlide.target_url) {
      if (currentSlide.target_url.startsWith('http')) {
        window.open(currentSlide.target_url, '_blank', 'noopener,noreferrer');
      } else {
        window.location.href = currentSlide.target_url;
      }
    } else if (onOpenPartnerModal) {
      onOpenPartnerModal();
    } else {
      window.location.href = '/contact';
    }
  };

  const badgeText = currentSlide?.badge_label?.trim() || 'PAID ADVT.';

  return (
    <section
      aria-label="Top Banner Advertisements"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`relative w-full overflow-hidden ${className}`}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        <div
          onClick={handleClick}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleClick();
            }
          }}
          className="group relative w-full h-[90px] sm:h-[135px] md:h-[160px] lg:h-[180px] rounded-xl sm:rounded-2xl overflow-hidden border border-white/10 hover:border-[#DFBF7A]/60 bg-[#121316] shadow-xl transition-all duration-300 cursor-pointer select-none"
        >
          {/* Animated Slide Artwork Container: 100% Vibrant Visual Prominence */}
          <AnimatePresence mode="wait">
            <motion.div
              key={currentSlide?.id || (currentSlide as any)?._id || currentIndex}
              initial={{ opacity: 0, scale: 1.01 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.99 }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0 w-full h-full"
            >
              {/* Desktop Banner Image / GIF (100% Bright & Vibrant Artwork) */}
              <img
                src={currentSlide?.image_url}
                alt={currentSlide?.title || 'Advertisement'}
                className="w-full h-full object-cover object-center hidden sm:block transition-transform duration-700 group-hover:scale-[1.015]"
              />

              {/* Mobile Banner Image / GIF */}
              <img
                src={currentSlide?.mobile_image_url || currentSlide?.image_url}
                alt={currentSlide?.title || 'Advertisement'}
                className="w-full h-full object-cover object-center block sm:hidden"
              />

              {/* Minimal Soft Vignette strictly at bottom edge (keeps 85%+ of banner artwork 100% clear and unshaded) */}
              <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/55 via-black/20 to-transparent pointer-events-none" />
            </motion.div>
          </AnimatePresence>

          {/* Discreet Ad Badge (Official PAID ADVT. / SPONSORED Pill) */}
          <div className="absolute top-2 left-2.5 sm:top-3 sm:left-3.5 z-20 flex items-center gap-1.5 px-2.5 py-0.5 sm:py-1 rounded-[4px] bg-black/75 backdrop-blur-md border border-white/20 text-[#DFBF7A] text-[8px] sm:text-[9px] font-bold tracking-[0.16em] uppercase shadow-md pointer-events-none">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
            <span>{badgeText}</span>
          </div>

          {/* Subtle Corner Glassmorphism Tag (Subordinated so Banner Artwork Dominates) */}
          <div className="absolute bottom-2 left-2.5 sm:bottom-3 sm:left-3.5 z-20 max-w-[65%] sm:max-w-[45%] pointer-events-none">
            <div className="inline-flex items-center gap-2 px-2.5 sm:px-3 py-1 rounded-lg bg-black/60 backdrop-blur-md border border-white/15 shadow-lg">
              <span className="text-[9px] sm:text-[10px] font-semibold text-[#DFBF7A] tracking-wider uppercase truncate">
                {currentSlide?.advertiser_name || 'Featured Partner'}
              </span>
              {currentSlide?.title && (
                <>
                  <span className="hidden sm:inline text-white/30 text-xs">•</span>
                  <span className="hidden sm:inline text-[11px] font-light text-white/90 truncate max-w-[220px]">
                    {currentSlide.title}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Subtle Corner CTA Action Pill */}
          <div className="absolute bottom-2 right-2.5 sm:bottom-3 sm:right-3.5 z-20">
            <span className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1 sm:py-1.5 rounded-lg bg-[#C5A059] hover:bg-[#B38D45] text-[#0E0F12] text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider shadow-lg group-hover:scale-105 transition-transform duration-200">
              <span>{currentSlide?.cta_text || 'Learn More'}</span>
              <span className="text-[10px] leading-none">↗</span>
            </span>
          </div>

          {/* Previous / Next Mini Arrows (Desktop hover) */}
          {activeSlides.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setCurrentIndex((prev) => (prev - 1 + activeSlides.length) % activeSlides.length);
                }}
                className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full bg-black/60 hover:bg-black/90 border border-white/20 text-white/80 hover:text-[#DFBF7A] items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                aria-label="Previous advertisement"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setCurrentIndex((prev) => (prev + 1) % activeSlides.length);
                }}
                className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full bg-black/60 hover:bg-black/90 border border-white/20 text-white/80 hover:text-[#DFBF7A] items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                aria-label="Next advertisement"
              >
                ›
              </button>
            </>
          )}

          {/* Slide Indicator Dots (Bottom Right) */}
          {activeSlides.length > 1 && (
            <div className="absolute bottom-1.5 sm:bottom-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 sm:gap-1.5">
              {activeSlides.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentIndex(i);
                  }}
                  className={`h-1 sm:h-1.5 rounded-full transition-all duration-300 ${
                    i === (currentIndex % activeSlides.length)
                      ? 'w-4 sm:w-6 bg-[#DFBF7A]'
                      : 'w-1 sm:w-1.5 bg-white/30 hover:bg-white/60'
                  }`}
                  aria-label={`Slide ${i + 1}`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
