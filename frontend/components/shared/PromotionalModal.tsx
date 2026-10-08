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
  const [items, setItems] = useState<PromoData[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    let isMounted = true;
    let timerFired = false;
    let loadedItems: PromoData[] = [];
    let shouldOpen = true;

    try {
      const dismissed = sessionStorage.getItem('krazynepal_promo_dismissed');
      if (dismissed) {
        return;
      }

      // 1800ms delay timer before displaying the popup
      const timer = setTimeout(() => {
        timerFired = true;
        if (isMounted && shouldOpen && loadedItems.length > 0) {
          setItems(loadedItems);
          setCurrentIndex(0);
          if (loadedItems[0].ad_id) {
            adsApi.recordImpression(loadedItems[0].ad_id).catch(() => {});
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
          if (!data || data.is_enabled === false) {
            shouldOpen = false;
            clearTimeout(timer);
            return;
          }

          const rawList: any[] = Array.isArray(data.items) && data.items.length > 0
            ? data.items
            : data.title && data.image_url
            ? [data]
            : [];

          if (rawList.length === 0) {
            shouldOpen = false;
            clearTimeout(timer);
            return;
          }

          loadedItems = rawList.map((item) => ({
            is_enabled: true,
            badge: item.badge || 'Featured',
            category_label: item.category_label || '',
            title: item.title,
            description: item.description || '',
            image_url: item.image_url,
            cta_text: item.cta_text || 'Learn More →',
            cta_link: item.cta_link || '/events',
            ad_id: item.ad_id,
            source: item.source,
          }));

          // If the timer already elapsed, show the modal now
          if (timerFired && loadedItems.length > 0) {
            setItems(loadedItems);
            setCurrentIndex(0);
            if (loadedItems[0].ad_id) {
              adsApi.recordImpression(loadedItems[0].ad_id).catch(() => {});
            }
            setIsOpen(true);
          }
        })
        .catch(() => {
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

  // Auto-slide banner rotation every 5 seconds when multiple pop-ups exist
  useEffect(() => {
    if (!isOpen || items.length <= 1 || isPaused) return;

    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % items.length);
    }, 5000);

    return () => clearInterval(interval);
  }, [isOpen, items.length, isPaused]);

  // Record impression when slide changes
  useEffect(() => {
    if (isOpen && items[currentIndex]?.ad_id) {
      adsApi.recordImpression(items[currentIndex].ad_id!).catch(() => {});
    }
  }, [isOpen, currentIndex, items]);

  const handleDismiss = () => {
    setIsOpen(false);
    try {
      sessionStorage.setItem('krazynepal_promo_dismissed', 'true');
    } catch {
      // ignore
    }
  };

  const currentPromo = items[currentIndex];
  if (!currentPromo) {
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
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            className="relative w-full max-w-[500px] my-auto bg-[#FAF8F5] border border-[#E6E1D8] shadow-2xl z-10 overflow-hidden rounded-2xl max-h-[92vh] flex flex-col"
          >
            {/* Slide Index Badge (When multiple slides exist) */}
            {items.length > 1 && (
              <span className="absolute top-3 left-3 z-30 px-2.5 py-0.5 rounded-full bg-black/60 backdrop-blur-sm text-white text-[10px] font-mono tracking-wider shadow">
                {currentIndex + 1} / {items.length}
              </span>
            )}

            {/* Close Button */}
            <button
              onClick={handleDismiss}
              aria-label="Close promotion"
              className="absolute top-3 right-3 z-30 w-8 h-8 flex items-center justify-center bg-black/60 hover:bg-black/90 text-white transition-colors duration-200 text-sm rounded-full shadow-md"
            >
              ✕
            </button>

            {/* Poster / Flyer Image Container */}
            <div className="relative w-full bg-stone-950 overflow-hidden flex items-center justify-center shrink-0 min-h-[220px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentPromo.ad_id || currentIndex}
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.3 }}
                  className="w-full flex items-center justify-center"
                >
                  {currentPromo.cta_link?.startsWith('http://') || currentPromo.cta_link?.startsWith('https://') ? (
                    <a
                      href={currentPromo.cta_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        if (currentPromo.ad_id) adsApi.recordClick(currentPromo.ad_id).catch(() => {});
                        handleDismiss();
                      }}
                      className="w-full block text-center"
                    >
                      <img
                        src={currentPromo.image_url}
                        alt={currentPromo.title}
                        className="w-full max-h-[56vh] sm:max-h-[64vh] object-contain mx-auto block hover:opacity-95 transition-opacity"
                      />
                    </a>
                  ) : (
                    <Link
                      href={currentPromo.cta_link || '/events'}
                      onClick={() => {
                        if (currentPromo.ad_id) adsApi.recordClick(currentPromo.ad_id).catch(() => {});
                        handleDismiss();
                      }}
                      className="w-full block text-center"
                    >
                      <img
                        src={currentPromo.image_url}
                        alt={currentPromo.title}
                        className="w-full max-h-[56vh] sm:max-h-[64vh] object-contain mx-auto block hover:opacity-95 transition-opacity"
                      />
                    </Link>
                  )}
                </motion.div>
              </AnimatePresence>

              {/* Prev / Next Controls (When multiple slides exist) */}
              {items.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCurrentIndex((prev) => (prev - 1 + items.length) % items.length);
                    }}
                    aria-label="Previous banner"
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 flex items-center justify-center bg-black/50 hover:bg-black/80 text-white rounded-full text-lg transition-all shadow"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCurrentIndex((prev) => (prev + 1) % items.length);
                    }}
                    aria-label="Next banner"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 flex items-center justify-center bg-black/50 hover:bg-black/80 text-white rounded-full text-lg transition-all shadow"
                  >
                    ›
                  </button>

                  {/* Indicator Dots */}
                  <div className="absolute bottom-2.5 left-0 right-0 flex items-center justify-center gap-1.5 z-20">
                    {items.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCurrentIndex(idx);
                        }}
                        aria-label={`Go to slide ${idx + 1}`}
                        className={`h-1.5 rounded-full transition-all duration-300 ${
                          idx === currentIndex
                            ? 'w-6 bg-white shadow'
                            : 'w-1.5 bg-white/50 hover:bg-white/80'
                        }`}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Content & Actions */}
            <div className="p-4 sm:p-6 text-center bg-[#FAF8F5] overflow-y-auto">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentPromo.ad_id || currentIndex}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.25 }}
                >
                  {currentPromo.badge && (
                    <span className="text-[10px] uppercase tracking-[0.22em] font-medium text-[#8A1F2D] block mb-1">
                      {currentPromo.badge}
                    </span>
                  )}
                  <h3 className="font-serif text-lg sm:text-2xl font-normal text-[#181716] leading-snug mb-1.5">
                    {currentPromo.title}
                  </h3>
                  {currentPromo.description ? (
                    <p className="text-stone-600 text-xs sm:text-sm leading-relaxed mb-4 font-light max-w-sm mx-auto line-clamp-2">
                      {currentPromo.description}
                    </p>
                  ) : (
                    <div className="mb-3" />
                  )}

                  <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                    {currentPromo.cta_link?.startsWith('http://') || currentPromo.cta_link?.startsWith('https://') ? (
                      <a
                        href={currentPromo.cta_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          if (currentPromo.ad_id) adsApi.recordClick(currentPromo.ad_id).catch(() => {});
                          handleDismiss();
                        }}
                        className="w-full sm:w-auto btn-resort-primary text-center px-6 py-2.5 text-sm"
                      >
                        {currentPromo.cta_text || 'Learn More →'}
                      </a>
                    ) : (
                      <Link
                        href={currentPromo.cta_link || '/events'}
                        onClick={() => {
                          if (currentPromo.ad_id) adsApi.recordClick(currentPromo.ad_id).catch(() => {});
                          handleDismiss();
                        }}
                        className="w-full sm:w-auto btn-resort-primary text-center px-6 py-2.5 text-sm"
                      >
                        {currentPromo.cta_text || 'Learn More →'}
                      </Link>
                    )}
                    <button
                      onClick={handleDismiss}
                      className="w-full sm:w-auto text-xs text-stone-500 hover:text-stone-900 tracking-wider uppercase font-medium py-2 px-3 transition-colors"
                    >
                      Dismiss
                    </button>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
