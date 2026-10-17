'use client';

import { useState, useEffect, useRef } from 'react';
import { adsApi } from '@/lib/api';
import type { AdCampaign } from '@/types';
import { Sparkles, ArrowRight } from '@/lib/icons';
import Link from 'next/link';

export default function PromotedVenueBanner() {
  const [promotedAd, setPromotedAd] = useState<AdCampaign | null>(null);
  const impressionRecordedRef = useRef(false);

  useEffect(() => {
    adsApi.list({ placement: 'palace_boost', limit: 1 })
      .then((res) => {
        const list = res.data.ads || [];
        if (list.length > 0) {
          const ad = list[0];
          setPromotedAd(ad);
          const adId = ad.id ?? ad._id;
          if (adId && !impressionRecordedRef.current) {
            impressionRecordedRef.current = true;
            adsApi.recordImpression(adId).catch(() => {});
          }
        }
      })
      .catch((err) => {
        console.error('Failed to load promoted venue ad:', err);
      });
  }, []);

  if (!promotedAd) return null;

  const handlePromotedClick = () => {
    const adId = promotedAd.id ?? promotedAd._id;
    if (adId) {
      adsApi.recordClick(adId).catch(() => {});
    }
  };

  return (
    <div className="mb-10 rounded-2xl overflow-hidden border border-[#DFBF7A]/50 bg-gradient-to-r from-[#FAF8F5] to-white p-6 sm:p-8 shadow-sm">
      <div className="flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <span className="p-1 rounded bg-[#C49A45]/15 text-[#8A1F2D]">
              <Sparkles className="w-3.5 h-3.5" />
            </span>
            <span className="text-[10px] tracking-[0.24em] uppercase font-semibold text-[#8A1F2D]">
              {promotedAd.badge_label || 'Featured Celebration Partner'}
            </span>
          </div>
          <h3 className="font-serif text-2xl sm:text-3xl font-light text-[#181716] leading-snug">
            {promotedAd.title}
          </h3>
          <p className="text-stone-600 text-sm font-light mt-2 max-w-xl leading-relaxed">
            {promotedAd.description || `Premier celebration venue presented by ${promotedAd.advertiser_name}`}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            {promotedAd.target_url ? (
              <a
                href={promotedAd.target_url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handlePromotedClick}
                className="btn-resort-primary text-xs uppercase tracking-wider inline-flex items-center gap-1.5"
              >
                Explore Venue &amp; Dates <ArrowRight className="w-3.5 h-3.5" />
              </a>
            ) : null}

            {promotedAd.discount_code && (
              <span className="text-xs font-mono text-[#8A1F2D] bg-[#8A1F2D]/10 px-3 py-1.5 rounded-full font-semibold">
                Use Code: {promotedAd.discount_code}
              </span>
            )}
          </div>
        </div>

        {promotedAd.image_url && (
          <div className="w-full md:w-80 h-48 rounded-xl overflow-hidden shadow-sm shrink-0">
            <img
              src={promotedAd.image_url}
              alt={promotedAd.title}
              className="w-full h-full object-cover"
            />
          </div>
        )}
      </div>
    </div>
  );
}
