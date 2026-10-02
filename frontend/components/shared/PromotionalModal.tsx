'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';

export default function PromotionalModal() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    try {
      const dismissed = sessionStorage.getItem('tarahara_promo_dismissed');
      if (!dismissed) {
        const timer = setTimeout(() => {
          setIsOpen(true);
        }, 1800);
        return () => clearTimeout(timer);
      }
    } catch {
      // ignore
    }
  }, []);

  const handleDismiss = () => {
    setIsOpen(false);
    try {
      sessionStorage.setItem('tarahara_promo_dismissed', 'true');
    } catch {
      // ignore
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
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
            className="relative w-full max-w-[480px] bg-[#FAF8F5] border border-[#E6E1D8] shadow-2xl z-10 overflow-hidden rounded-[2px]"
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
            <div className="relative h-56 w-full overflow-hidden bg-stone-900">
              <img
                src="https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1000&q=80"
                alt="Tarahara Utsav Celebration"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0E0F12]/80 via-transparent to-black/20" />
              <div className="absolute bottom-3 left-5">
                <span className="text-[10px] tracking-[0.24em] uppercase font-semibold text-[#DFBF7A]">
                  Tarahara Mega Event
                </span>
              </div>
            </div>

            {/* Content */}
            <div className="p-6 sm:p-8 text-center bg-[#FAF8F5]">
              <span className="text-[10px] uppercase tracking-[0.22em] font-medium text-[#8A1F2D] block mb-2">
                Featured Celebration
              </span>
              <h3 className="font-serif text-2xl sm:text-3xl font-light text-[#181716] leading-tight mb-3">
                Tarahara Spring Music &amp; Food Festival
              </h3>
              <p className="text-stone-600 text-xs sm:text-sm leading-relaxed mb-6 font-light max-w-sm mx-auto">
                Discover live performances, local food stalls, candidate voting campaigns, and exclusive venue bookings all weekend.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link
                  href="/events"
                  onClick={handleDismiss}
                  className="w-full sm:w-auto btn-resort-primary text-center"
                >
                  Explore Event Passes →
                </Link>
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
