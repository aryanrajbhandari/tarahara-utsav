'use client';

import { useState, useEffect, useRef } from 'react';
import { adsApi } from '@/lib/api';
import type { AdCampaign } from '@/types';
import { ExternalLink, Award } from '@/lib/icons';

export default function VotingSponsorBanner() {
  const [sponsorAd, setSponsorAd] = useState<AdCampaign | null>(null);
  const impressionRecordedRef = useRef(false);

  useEffect(() => {
    adsApi.list({ placement: 'voting_sponsor', limit: 1 })
      .then((res) => {
        const list = res.data.ads || [];
        if (list.length > 0) {
          const ad = list[0];
          setSponsorAd(ad);
          const adId = ad.id ?? ad._id;
          if (adId && !impressionRecordedRef.current) {
            impressionRecordedRef.current = true;
            adsApi.recordImpression(adId).catch(() => {});
          }
        }
      })
      .catch((err) => {
        console.error('Failed to load voting sponsor ad:', err);
      });
  }, []);

  if (!sponsorAd) return null;

  const handleSponsorClick = () => {
    const adId = sponsorAd.id ?? sponsorAd._id;
    if (adId) {
      adsApi.recordClick(adId).catch(() => {});
    }
    if (sponsorAd.target_url) {
      window.open(sponsorAd.target_url, '_blank');
    }
  };

  return (
    <div
      onClick={handleSponsorClick}
      className={`group cursor-pointer mb-8 rounded-2xl overflow-hidden border border-[#DFBF7A]/40 bg-gradient-to-r from-[#181716] via-[#2A231C] to-[#181716] p-4 sm:p-5 text-white shadow-md transition-all hover:border-[#DFBF7A]`}
    >
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        {/* Left: Branding badge & details */}
        <div className="flex items-center gap-3 sm:gap-4 w-full sm:w-auto min-w-0">
          {sponsorAd.image_url && (
            <div className="w-14 h-14 sm:w-20 sm:h-20 rounded-xl overflow-hidden bg-white/10 shrink-0 border border-white/20">
              <img
                src={sponsorAd.image_url}
                alt={sponsorAd.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[10px] tracking-[0.2em] uppercase font-semibold text-[#DFBF7A] mb-1">
              <Award className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{sponsorAd.badge_label || 'Official Voting Partner'}</span>
            </div>
            <h4 className="font-serif text-lg sm:text-xl font-normal text-white leading-tight truncate">
              {sponsorAd.title}
            </h4>
            <p className="text-xs text-stone-300 font-light mt-0.5 line-clamp-1">
              {sponsorAd.description || `Supported by ${sponsorAd.advertiser_name}`}
            </p>
          </div>
        </div>

        {/* Right: CTA & Discount badge */}
        <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/10">
          {sponsorAd.discount_code && (
            <span className="text-[10px] sm:text-[11px] font-mono bg-[#8A1F2D] text-white px-2.5 py-1 rounded-md font-semibold tracking-wider">
              CODE: {sponsorAd.discount_code}
            </span>
          )}
          <span className="flex items-center gap-1 text-xs font-medium text-[#DFBF7A] group-hover:text-white transition-colors ml-auto sm:ml-0">
            Learn More
            <ExternalLink className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </div>
  );
}
