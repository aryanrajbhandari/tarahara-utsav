'use client';

import { useState, useEffect, useRef } from 'react';
import { adsApi } from '@/lib/api';
import type { AdCampaign } from '@/types';
import { MessageCircle, Phone, ExternalLink, Sparkles, Tag } from '@/lib/icons';

interface Props {
  venueName?: string;
}

const CATEGORIES = [
  { label: 'All Vendors', value: 'all' },
  { label: 'Photography', value: 'photography' },
  { label: 'Bridal Makeup', value: 'bridal_makeup' },
  { label: 'Theme Decor', value: 'decoration' },
  { label: 'Music & DJ', value: 'music_dj' },
  { label: 'Cakes & Catering', value: 'cake_bakery' },
];

export default function PartyPalaceVendors({ venueName = 'this venue' }: Props) {
  const [vendors, setVendors] = useState<AdCampaign[]>([]);
  const [activeCategory, setActiveCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const seenImpressionsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setLoading(true);
    adsApi.list({ placement: 'palace_vendor', category: activeCategory, limit: 12 })
      .then((res) => {
        const list = res.data.ads || [];
        setVendors(list);
        // Record unique impressions only once per session
        list.forEach((ad: AdCampaign) => {
          const adId = ad.id ?? ad._id;
          if (adId && !seenImpressionsRef.current.has(adId)) {
            seenImpressionsRef.current.add(adId);
            adsApi.recordImpression(adId).catch(() => {});
          }
        });
      })
      .catch((err) => {
        console.error('Failed to load party palace vendors:', err);
      })
      .finally(() => setLoading(false));
  }, [activeCategory]);

  const handleWhatsAppInquiry = (ad: AdCampaign) => {
    const adId = ad.id ?? ad._id;
    if (adId) {
      adsApi.recordLead(adId).catch(() => {});
    }
    if (!ad.whatsapp_number) return;
    const phone = ad.whatsapp_number.replace(/\D/g, '');
    const cleanPhone = phone.startsWith('977') ? phone : `977${phone}`;
    const text = encodeURIComponent(
      `Hello ${ad.advertiser_name || ad.title}, I found your services on KrazyNepal while planning an event at ${venueName}. I would like to inquire about your availability and packages.`
    );
    window.open(`https://wa.me/${cleanPhone}?text=${text}`, '_blank');
  };

  const handleCallInquiry = (ad: AdCampaign) => {
    const adId = ad.id ?? ad._id;
    if (adId) {
      adsApi.recordLead(adId).catch(() => {});
    }
    if (ad.phone_number) {
      window.location.href = `tel:${ad.phone_number}`;
    }
  };

  const handleExternalClick = (ad: AdCampaign) => {
    const adId = ad.id ?? ad._id;
    if (adId) {
      adsApi.recordClick(adId).catch(() => {});
    }
    if (ad.target_url) {
      window.open(ad.target_url, '_blank');
    }
  };

  return (
    <section className="mt-16 pt-12 border-t border-[#E6E1D8]">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="p-1 rounded bg-[#C49A45]/10 text-[#C49A45]">
              <Sparkles className="w-4 h-4" />
            </span>
            <span className="text-[11px] tracking-[0.24em] uppercase font-semibold text-[#8A1F2D]">
              Celebration Partners
            </span>
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-light text-[#181716]">
            Recommended Wedding &amp; Event Vendors
          </h2>
          <p className="text-stone-500 text-sm mt-1 max-w-xl font-light">
            Verified photography studios, bridal stylists, flower decorators, and musical entertainers for your banquet reception at {venueName}.
          </p>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.value}
              onClick={() => setActiveCategory(cat.value)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                activeCategory === cat.value
                  ? 'bg-[#181716] text-[#DFBF7A]'
                  : 'bg-[#F4F1EA] text-stone-600 hover:bg-[#EAE5DC]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-72 rounded-2xl bg-stone-100 animate-pulse border border-[#E6E1D8]" />
          ))}
        </div>
      ) : vendors.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {vendors.map((vendor) => {
            const vId = vendor.id ?? vendor._id;
            return (
              <div
                key={vId}
                className="group flex flex-col justify-between bg-white rounded-2xl border border-[#E6E1D8] overflow-hidden hover:shadow-lg transition-all duration-300"
              >
                <div>
                  {/* Vendor Photo Banner */}
                  <div className="relative h-48 w-full overflow-hidden bg-stone-100">
                    <img
                      src={vendor.image_url}
                      alt={vendor.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-[#181716]/85 backdrop-blur-sm text-[#DFBF7A] text-[10px] tracking-wider uppercase font-semibold px-2.5 py-1 rounded-full shadow-sm">
                      <Sparkles className="w-3 h-3 text-[#DFBF7A]" />
                      {vendor.badge_label || 'Featured Partner'}
                    </div>

                    {vendor.discount_code && (
                      <div className="absolute top-3 right-3 flex items-center gap-1 bg-[#8A1F2D] text-white text-[10px] font-medium px-2 py-0.5 rounded shadow">
                        <Tag className="w-2.5 h-2.5" />
                        Code: {vendor.discount_code}
                      </div>
                    )}
                  </div>

                  {/* Body */}
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-medium uppercase tracking-wider text-[#C49A45]">
                        {vendor.vendor_category?.replace('_', ' ') || 'Specialist'}
                      </span>
                      {vendor.price_starting_from && (
                        <span className="text-xs font-semibold text-stone-800">
                          From Rs. {vendor.price_starting_from.toLocaleString('en-NP')}
                        </span>
                      )}
                    </div>
                    <h3 className="font-serif text-lg font-normal text-[#181716] group-hover:text-[#8A1F2D] transition-colors leading-snug">
                      {vendor.title}
                    </h3>
                    <p className="text-xs text-stone-500 font-medium mb-2">
                      by {vendor.advertiser_name}
                    </p>
                    {vendor.description && (
                      <p className="text-xs text-stone-600 line-clamp-2 font-light leading-relaxed mb-4">
                        {vendor.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Lead Conversion Buttons */}
                <div className="p-5 pt-0 border-t border-stone-100 mt-2 flex items-center gap-2">
                  {vendor.whatsapp_number ? (
                    <button
                      onClick={() => handleWhatsAppInquiry(vendor)}
                      className="flex-1 flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#20BD5A] text-white text-xs font-medium py-2.5 px-3 rounded-xl shadow-sm transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Inquire on WhatsApp
                    </button>
                  ) : vendor.target_url ? (
                    <button
                      onClick={() => handleExternalClick(vendor)}
                      className="flex-1 flex items-center justify-center gap-2 bg-[#181716] hover:bg-[#2A2826] text-white text-xs font-medium py-2.5 px-3 rounded-xl transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      View Portfolio
                    </button>
                  ) : null}

                  {vendor.phone_number && (
                    <button
                      onClick={() => handleCallInquiry(vendor)}
                      title={`Call ${vendor.phone_number}`}
                      className="p-2.5 rounded-xl border border-[#E6E1D8] text-stone-700 hover:bg-[#FAF8F5] transition-colors"
                    >
                      <Phone className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Empty / Partner Invitation State */
        <div className="bg-[#FAF8F5] border border-dashed border-[#DFBF7A]/50 rounded-2xl p-8 sm:p-10 text-center max-w-2xl mx-auto">
          <div className="w-12 h-12 rounded-full bg-[#DFBF7A]/15 text-[#8A1F2D] flex items-center justify-center mx-auto mb-3">
            <Sparkles className="w-6 h-6" />
          </div>
          <h3 className="font-serif text-xl font-light text-[#181716] mb-2">
            Are you a Wedding or Celebration Vendor?
          </h3>
          <p className="text-stone-600 text-xs sm:text-sm font-light max-w-md mx-auto mb-5 leading-relaxed">
            Showcase your photography studio, bridal salon, or decor services directly to couples and families booking celebration venues across Nepal.
          </p>
          <a
            href="mailto:krazynepal9@gmail.com?subject=Vendor%20Partnership%20Inquiry"
            className="inline-flex items-center gap-2 btn-resort-primary text-xs uppercase tracking-wider"
          >
            Partner With KrazyNepal →
          </a>
        </div>
      )}
    </section>
  );
}
