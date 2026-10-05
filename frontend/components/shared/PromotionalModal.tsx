'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { eventsApi, adsApi } from '@/lib/api';

interface PromoData {
  is_enabled: boolean;
  badge: string;
  category_label: string;
  title: string;
  description: string;
  image_url: string;
  cta_text: string;
  cta_link: string;
  ad_id?: string;
  source?: string;
}

const DEFAULT_PROMO: PromoData = {
  is_enabled: true,
  badge: 'Featured Celebration',
  category_label: 'Nepal Mega Event',
  title: 'Nepal Spring Music & Food Festival',
  description:
    'Discover live performances, local food stalls, candidate voting campaigns, and exclusive venue bookings all weekend.',
  image_url:
    'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1000&q=80',
  cta_text: 'Explore Event Passes →',
  cta_link: '/events',
};

export default function PromotionalModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [promo, setPromo] = useState<PromoData>(DEFAULT_PROMO);

  useEffect(() => {
    let isMounted = true;
    let timerFired = false;
    let loadedPromo: PromoData | null = null;
    let shouldOpen = true;

    try {
      const dismissed = sessionStorage.getItem('krazynepal_promo_dismissed');
      if (dismissed) {
        return;
      }

      // Schedule the 1800ms delay timer in parallel
      const timer = setTimeout(() => {
        timerFired = true;
        if (isMounted && shouldOpen) {
          if (loadedPromo) {
            setPromo(loadedPromo);
            if (loadedPromo.ad_id) {
              adsApi.recordImpression(loadedPromo.ad_id).catch(() => {});
            }
          }
          setIsOpen(true);
        }
      }, 1800);

      // Fetch dynamic promo data from backend
      eventsApi
        .getPromoModal()
        .then((res) => {
          if (!isMounted) return;
          const data = res.data;
          if (data && data.is_enabled === false) {
            shouldOpen = false;
            clearTimeout(timer);
            return;
          }

          if (data && data.title) {
            loadedPromo = {
              is_enabled: data.is_enabled ?? true,
              badge: data.badge || DEFAULT_PROMO.badge,
              category_label: data.category_label || DEFAULT_PROMO.category_label,
              title: data.title || DEFAULT_PROMO.title,
              description: data.description || DEFAULT_PROMO.description,
              image_url: data.image_url || DEFAULT_PROMO.image_url,
              cta_text: data.cta_text || DEFAULT_PROMO.cta_text,
              cta_link: data.cta_link || DEFAULT_PROMO.cta_link,
              ad_id: data.ad_id,
              source: data.source,
            };

            // If the timer already elapsed, update state immediately
            if (timerFired) {
              setPromo(loadedPromo);
              setIsOpen(true);
              if (data.ad_id) {
                adsApi.recordImpression(data.ad_id).catch(() => {});
              }
            }
          }
        })
        .catch(() => {
          // Graceful fallback to default promo if backend is unreachable
        });

      return () => {
        isMounted = false;
        clearTimeout(timer);
      };
    } catch {
      // ignore
    }
  }, []);

  const handleDismiss = () => {
    setIsOpen(false);
    try {
      sessionStorage.setItem('krazynepal_promo_dismissed', 'true');
    } catch {
      // ignore
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            onClick={handleDismiss}
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
          />

          {/* Centered Commercial Overlay */}
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-[480px] my-auto bg-[#FAF8F5] border border-[#E6E1D8] shadow-2xl z-10 overflow-hidden rounded-2xl sm:rounded-[2px] max-h-[92vh] flex flex-col"
          >
            {/* Close Button */}
            <button
              onClick={handleDismiss}
              aria-label="Close promotion"
              className="absolute top-3 right-3 z-20 w-8 h-8 flex items-center justify-center bg-black/50 hover:bg-black/80 text-white transition-colors duration-200 text-sm rounded-full"
            >
              ✕
            </button>

            {/* Event / Celebration Image */}
            <div className="relative h-44 sm:h-56 w-full overflow-hidden bg-stone-900 shrink-0">
              <img
                src={promo.image_url}
                alt={promo.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0E0F12]/80 via-transparent to-black/20" />
              <div className="absolute bottom-3 left-4 sm:left-5">
                <span className="text-[10px] tracking-[0.24em] uppercase font-semibold text-[#DFBF7A]">
                  {promo.category_label}
                </span>
              </div>
            </div>

            {/* Content */}
            <div className="p-5 sm:p-8 text-center bg-[#FAF8F5] overflow-y-auto">
              <span className="text-[10px] uppercase tracking-[0.22em] font-medium text-[#8A1F2D] block mb-1.5 sm:mb-2">
                {promo.badge}
              </span>
              <h3 className="font-serif text-xl sm:text-3xl font-light text-[#181716] leading-tight mb-2 sm:mb-3">
                {promo.title}
              </h3>
              <p className="text-stone-600 text-xs sm:text-sm leading-relaxed mb-6 font-light max-w-sm mx-auto line-clamp-3">
                {promo.description}
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                {promo.cta_link?.startsWith('http://') || promo.cta_link?.startsWith('https://') ? (
                  <a
                    href={promo.cta_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      if (promo.ad_id) adsApi.recordClick(promo.ad_id).catch(() => {});
                      handleDismiss();
                    }}
                    className="w-full sm:w-auto btn-resort-primary text-center"
                  >
                    {promo.cta_text}
                  </a>
                ) : (
                  <Link
                    href={promo.cta_link || '/events'}
                    onClick={() => {
                      if (promo.ad_id) adsApi.recordClick(promo.ad_id).catch(() => {});
                      handleDismiss();
                    }}
                    className="w-full sm:w-auto btn-resort-primary text-center"
                  >
                    {promo.cta_text}
                  </Link>
                )}
                <button
                  onClick={handleDismiss}
                  className="w-full sm:w-auto text-xs text-stone-500 hover:text-stone-900 tracking-wider uppercase font-medium py-2 px-3 transition-colors"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
