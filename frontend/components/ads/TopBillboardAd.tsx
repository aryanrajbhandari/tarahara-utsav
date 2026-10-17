'use client';

import { useState, useEffect, useRef } from 'react';
import { adsApi } from '@/lib/api';
import type { AdCampaign } from '@/types';

interface TopBillboardAdProps {
  placement?: string;
  className?: string;
}

export default function TopBillboardAd({
  placement = 'homepage_billboard',
  className = '',
}: TopBillboardAdProps) {
  const [ad, setAd] = useState<AdCampaign | null>(null);
  const [loaded, setLoaded] = useState(false);
  const impressionRecordedRef = useRef(false);

  useEffect(() => {
    let isMounted = true;

    const fetchAd = async () => {
      try {
        // First try the primary placement (homepage_billboard)
        const res = await adsApi.list({ placement, limit: 3 });
        const list = res.data.ads || [];

        if (list.length > 0) {
          if (isMounted) {
            setAd(list[0]);
            setLoaded(true);
          }
          return;
        }

        // Fallback to global_topbar if placement was homepage_billboard and none found
        if (placement === 'homepage_billboard') {
          const fallbackRes = await adsApi.list({ placement: 'global_topbar', limit: 1 });
          const fallbackList = fallbackRes.data.ads || [];
          if (fallbackList.length > 0 && isMounted) {
            setAd(fallbackList[0]);
            setLoaded(true);
            return;
          }
        }

        if (isMounted) setLoaded(true);
      } catch (err) {
        console.error('Failed to load top billboard ad:', err);
        if (isMounted) setLoaded(true);
      }
    };

    fetchAd();

    return () => {
      isMounted = false;
    };
  }, [placement]);

  // Record impression once when ad is rendered
  useEffect(() => {
    if (!ad || impressionRecordedRef.current) return;
    const adId = ad.id ?? ad._id;
    if (adId) {
      impressionRecordedRef.current = true;
      adsApi.recordImpression(adId).catch(() => {});
    }
  }, [ad]);

  if (!loaded || !ad) {
    return null;
  }

  const handleClick = () => {
    const adId = ad.id ?? ad._id;
    if (adId) {
      adsApi.recordClick(adId).catch(() => {});
    }
    if (ad.target_url) {
      window.open(ad.target_url, '_blank', 'noopener,noreferrer');
    }
  };

  const adId = ad.id ?? ad._id;
  const badgeText = ad.badge_label?.trim() || 'PAID ADVT.';

  return (
    <aside
      aria-label="Paid Advertisement"
      className={`w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-6 sm:mb-8 ${className}`}
    >
      <div
        onClick={handleClick}
        role={ad.target_url ? 'button' : undefined}
        tabIndex={ad.target_url ? 0 : undefined}
        onKeyDown={(e) => {
          if (ad.target_url && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            handleClick();
          }
        }}
        className={`relative overflow-hidden rounded-xl sm:rounded-2xl border border-white/10 hover:border-[#DFBF7A]/60 bg-gradient-to-r from-[#121316] via-[#1A1815] to-[#121316] shadow-xl group transition-all duration-300 ${
          ad.target_url ? 'cursor-pointer' : ''
        }`}
      >
        {/* Official PAID ADVT. Badge */}
        <div className="absolute top-2.5 right-2.5 sm:top-3.5 sm:right-3.5 z-20 flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] bg-black/85 backdrop-blur-md border border-white/20 text-[#DFBF7A] text-[9px] sm:text-[10px] font-bold tracking-[0.16em] uppercase shadow-md pointer-events-none select-none">
          <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
          <span>{badgeText}</span>
        </div>

        {/* Banner Media Display */}
        <div className="relative w-full flex items-center justify-center overflow-hidden bg-black/40">
          {/* Desktop Creative */}
          <img
            src={ad.image_url}
            alt={ad.title || `${ad.advertiser_name} Advertisement`}
            className={`w-full h-auto max-h-[170px] sm:max-h-[210px] md:max-h-[230px] object-cover sm:object-contain object-center transition-transform duration-500 group-hover:scale-[1.01] ${
              ad.mobile_image_url ? 'hidden sm:block' : 'block'
            }`}
          />

          {/* Mobile-Optimized Creative (if provided) */}
          {ad.mobile_image_url && (
            <img
              src={ad.mobile_image_url}
              alt={ad.title || `${ad.advertiser_name} Advertisement`}
              className="w-full h-auto max-h-[150px] object-cover object-center block sm:hidden transition-transform duration-500 group-hover:scale-[1.01]"
            />
          )}

          {/* Subtle gradient overlay on hover */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
        </div>

        {/* Optional Action Pill for External Link */}
        {ad.target_url && (
          <div className="absolute bottom-2.5 right-2.5 sm:bottom-3 sm:right-3 z-20 hidden sm:flex items-center gap-1 px-3 py-1 rounded-full bg-[#DFBF7A] text-[#0E0F12] text-[10px] font-semibold uppercase tracking-wider shadow-lg group-hover:bg-white group-hover:shadow-amber-900/30 transition-all duration-300">
            <span>{ad.cta_text || 'Learn More'}</span>
            <span className="text-xs leading-none">↗</span>
          </div>
        )}
      </div>
    </aside>
  );
}
