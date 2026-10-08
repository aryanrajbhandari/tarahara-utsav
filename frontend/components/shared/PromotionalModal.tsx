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

export default function PromotionalModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [promo, setPromo] = useState<PromoData | null>(null);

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

      // 1800ms delay timer before displaying the popup
      const timer = setTimeout(() => {
        timerFired = true;
        if (isMounted && shouldOpen && loadedPromo) {
          setPromo(loadedPromo);
          if (loadedPromo.ad_id) {
            adsApi.recordImpression(loadedPromo.ad_id).catch(() => {});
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
          if (!data || data.is_enabled === false || !data.title || !data.image_url) {
            shouldOpen = false;
            clearTimeout(timer);
            return;
          }

          loadedPromo = {
            is_enabled: true,
            badge: data.badge || 'Featured',
            category_label: data.category_label || '',
            title: data.title,
            description: data.description || '',
            image_url: data.image_url,
            cta_text: data.cta_text || 'Learn More →',
            cta_link: data.cta_link || '/events',
            ad_id: data.ad_id,
            source: data.source,
          };

          // If the timer already elapsed, show the modal now
          if (timerFired) {
            setPromo(loadedPromo);
            if (loadedPromo.ad_id) {
              adsApi.recordImpression(loadedPromo.ad_id).catch(() => {});
            }
            setIsOpen(true);
          }
        })
        .catch(() => {
          // If backend is unreachable or has no active promo, do not show any popup
          shouldOpen = false;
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

  if (!promo) {
    return null;
  }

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
            className="relative w-full max-w-[500px] my-auto bg-[#FAF8F5] border border-[#E6E1D8] shadow-2xl z-10 overflow-hidden rounded-2xl max-h-[92vh] flex flex-col"
          >
            {/* Close Button */}
            <button
              onClick={handleDismiss}
              aria-label="Close promotion"
              className="absolute top-3 right-3 z-30 w-8 h-8 flex items-center justify-center bg-black/60 hover:bg-black/90 text-white transition-colors duration-200 text-sm rounded-full shadow-md"
            >
              ✕
            </button>

            {/* Poster / Flyer Image (Full uncropped display) */}
            <div className="relative w-full bg-stone-950 overflow-hidden flex items-center justify-center shrink-0">
              {promo.cta_link?.startsWith('http://') || promo.cta_link?.startsWith('https://') ? (
                <a
                  href={promo.cta_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    if (promo.ad_id) adsApi.recordClick(promo.ad_id).catch(() => {});
                    handleDismiss();
                  }}
                  className="w-full block text-center"
                >
                  <img
                    src={promo.image_url}
                    alt={promo.title}
                    className="w-full max-h-[56vh] sm:max-h-[64vh] object-contain mx-auto block hover:opacity-95 transition-opacity"
                  />
                </a>
              ) : (
                <Link
                  href={promo.cta_link || '/events'}
                  onClick={() => {
                    if (promo.ad_id) adsApi.recordClick(promo.ad_id).catch(() => {});
                    handleDismiss();
                  }}
                  className="w-full block text-center"
                >
                  <img
                    src={promo.image_url}
                    alt={promo.title}
                    className="w-full max-h-[56vh] sm:max-h-[64vh] object-contain mx-auto block hover:opacity-95 transition-opacity"
                  />
                </Link>
              )}
            </div>

            {/* Content & Actions */}
            <div className="p-4 sm:p-6 text-center bg-[#FAF8F5] overflow-y-auto">
              {promo.badge && (
                <span className="text-[10px] uppercase tracking-[0.22em] font-medium text-[#8A1F2D] block mb-1">
                  {promo.badge}
                </span>
              )}
              <h3 className="font-serif text-lg sm:text-2xl font-normal text-[#181716] leading-snug mb-1.5">
                {promo.title}
              </h3>
              {promo.description ? (
                <p className="text-stone-600 text-xs sm:text-sm leading-relaxed mb-4 font-light max-w-sm mx-auto line-clamp-2">
                  {promo.description}
                </p>
              ) : (
                <div className="mb-3" />
              )}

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
                    className="w-full sm:w-auto btn-resort-primary text-center px-6 py-2.5 text-sm"
                  >
                    {promo.cta_text || 'Learn More →'}
                  </a>
                ) : (
                  <Link
                    href={promo.cta_link || '/events'}
                    onClick={() => {
                      if (promo.ad_id) adsApi.recordClick(promo.ad_id).catch(() => {});
                      handleDismiss();
                    }}
                    className="w-full sm:w-auto btn-resort-primary text-center px-6 py-2.5 text-sm"
                  >
                    {promo.cta_text || 'Learn More →'}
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
