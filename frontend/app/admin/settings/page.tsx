'use client';

import { useEffect, useState } from 'react';
import { adminApi } from '@/lib/api';
import { toast } from 'sonner';
import {
  Settings,
  Building,
  Megaphone,
  Sparkles,
  Award,
  Truck,
  CheckCircle2,
  Save,
  UploadCloud,
  Eye,
  Trash2,
  X,
  ExternalLink,
} from '@/lib/icons';
import { motion, AnimatePresence } from 'framer-motion';

export default function AdminSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  // Module Toggles
  const [palacesEnabled, setPalacesEnabled] = useState(true);
  const [adsEnabled, setAdsEnabled] = useState(true);
  const [vendorShowcaseEnabled, setVendorShowcaseEnabled] = useState(true);
  const [promotedVenuesEnabled, setPromotedVenuesEnabled] = useState(true);
  const [votingSponsorsEnabled, setVotingSponsorsEnabled] = useState(true);
  const [adsenseEnabled, setAdsenseEnabled] = useState(false);
  const [adsenseClientId, setAdsenseClientId] = useState('');
  const [savingAdsense, setSavingAdsense] = useState(false);

  // Pop-up Ad & Promotional Modal
  const [promoEnabled, setPromoEnabled] = useState(true);
  const [promoMode, setPromoMode] = useState<'custom' | 'featured_event' | 'ad_campaign'>('custom');
  const [promoBadge, setPromoBadge] = useState('Featured Celebration');
  const [promoCategory, setPromoCategory] = useState('Nepal Mega Event');
  const [promoTitle, setPromoTitle] = useState('Nepal Spring Music & Food Festival');
  const [promoDescription, setPromoDescription] = useState('Discover live performances, local food stalls, candidate voting campaigns, and exclusive venue bookings all weekend.');
  const [promoImageUrl, setPromoImageUrl] = useState('https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1000&q=80');
  const [promoCtaText, setPromoCtaText] = useState('Explore Event Passes →');
  const [promoCtaLink, setPromoCtaLink] = useState('/events');
  const [uploadingPromoImage, setUploadingPromoImage] = useState(false);
  const [savingPromo, setSavingPromo] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  // E-commerce settings
  const [shippingFee, setShippingFee] = useState(150);
  const [freeShippingThreshold, setFreeShippingThreshold] = useState(2000);
  const [savingShipping, setSavingShipping] = useState(false);

  useEffect(() => {
    adminApi.getConfig()
      .then((res) => {
        const d = res.data;
        setPalacesEnabled(d.is_party_palace_section_enabled ?? d.is_hotel_section_enabled ?? true);
        setAdsEnabled(d.is_ads_enabled ?? true);
        setVendorShowcaseEnabled(d.is_party_palace_vendors_enabled ?? true);
        setPromotedVenuesEnabled(d.is_promoted_venues_enabled ?? true);
        setVotingSponsorsEnabled(d.is_voting_sponsors_enabled ?? true);
        setAdsenseEnabled(Boolean(d.is_google_adsense_enabled));
        if (d.google_adsense_client_id) setAdsenseClientId(d.google_adsense_client_id);
        if (d.shipping_fee !== undefined) setShippingFee(d.shipping_fee);
        if (d.free_shipping_threshold !== undefined) setFreeShippingThreshold(d.free_shipping_threshold);
        if (d.promo_modal) {
          const p = d.promo_modal as Record<string, any>;
          if (p.is_enabled !== undefined) setPromoEnabled(Boolean(p.is_enabled));
          if (p.mode) setPromoMode(p.mode);
          if (p.badge) setPromoBadge(p.badge);
          if (p.category_label) setPromoCategory(p.category_label);
          if (p.title) setPromoTitle(p.title);
          if (p.description) setPromoDescription(p.description);
          if (p.image_url) setPromoImageUrl(p.image_url);
          if (p.cta_text) setPromoCtaText(p.cta_text);
          if (p.cta_link) setPromoCtaLink(p.cta_link);
        }
      })
      .catch((err) => {
        toast.error('Failed to load system settings.');
        console.error(err);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleToggle = async (key: string, value: boolean, label: string) => {
    setUpdating(true);
    try {
      await adminApi.updateConfig({ [key]: value });
      toast.success(`${label} ${value ? 'activated' : 'paused'} successfully.`);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to update setting.');
      console.error(err);
    } finally {
      setUpdating(false);
    }
  };

  const handleSaveAdsense = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAdsense(true);
    try {
      await adminApi.updateConfig({
        google_adsense_client_id: adsenseClientId.trim(),
      });
      toast.success('Google AdSense Publisher ID updated successfully.');
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to update AdSense ID.');
    } finally {
      setSavingAdsense(false);
    }
  };

  const handleSaveShipping = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingShipping(true);
    try {
      await adminApi.updateConfig({
        shipping_fee: Number(shippingFee),
        free_shipping_threshold: Number(freeShippingThreshold),
      });
      toast.success('E-commerce shipping settings saved successfully.');
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to save shipping settings.');
    } finally {
      setSavingShipping(false);
    }
  };

  const handlePromoImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPromoImage(true);
    try {
      const res = await adminApi.uploadImage(file, 'ad');
      const url = res.data.secure_url || res.data.url;
      if (url) {
        setPromoImageUrl(url);
        toast.success('Pop-up ad image uploaded to Cloudinary!');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to upload image. Check Cloudinary settings.');
      console.error(err);
    } finally {
      setUploadingPromoImage(false);
    }
  };

  const handleSavePromo = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSavingPromo(true);
    try {
      await adminApi.updateConfig({
        promo_modal: {
          is_enabled: promoEnabled,
          mode: promoMode,
          badge: promoBadge.trim(),
          category_label: promoCategory.trim(),
          title: promoTitle.trim(),
          description: promoDescription.trim(),
          image_url: promoImageUrl.trim(),
          cta_text: promoCtaText.trim() || 'Learn More →',
          cta_link: promoCtaLink.trim() || '/events',
        },
      });
      toast.success('Website Pop-up Ad settings saved successfully.');
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to save Pop-up Ad settings.');
    } finally {
      setSavingPromo(false);
    }
  };

  const handleTogglePromoActive = async (newVal: boolean) => {
    setPromoEnabled(newVal);
    try {
      await adminApi.updateConfig({
        promo_modal: {
          is_enabled: newVal,
          mode: promoMode,
          badge: promoBadge.trim(),
          category_label: promoCategory.trim(),
          title: promoTitle.trim(),
          description: promoDescription.trim(),
          image_url: promoImageUrl.trim(),
          cta_text: promoCtaText.trim() || 'Learn More →',
          cta_link: promoCtaLink.trim() || '/events',
        },
      });
      toast.success(`Pop-up ad ${newVal ? 'activated' : 'paused'} successfully.`);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to update Pop-up Ad status.');
      setPromoEnabled(!newVal);
    }
  };

  if (loading) {
    return (
      <div className="p-7 space-y-5">
        <div className="animate-pulse bg-white rounded-3xl h-64 border border-stone-200" />
      </div>
    );
  }

  return (
    <div className="p-7 max-w-4xl space-y-8">
      <div>
        <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-[#8A1F2D] font-semibold mb-1">
          <Settings className="w-4 h-4" />
          Platform Configuration
        </div>
        <h1 className="font-serif text-3xl font-light text-stone-900">System Settings</h1>
        <p className="text-stone-500 text-xs mt-1">
          Configure optional modules, advertising controls, and e-commerce delivery thresholds.
        </p>
      </div>

      {/* ── 1. Optional Core Modules ────────────────────────────────────────── */}
      <div className="bg-white border border-stone-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="border-b border-stone-100 pb-4">
          <h2 className="font-serif text-xl font-light text-stone-900 flex items-center gap-2">
            <Building className="w-5 h-5 text-[#C49A45]" />
            Party Palace &amp; Venue Booking Module
          </h2>
          <p className="text-stone-400 text-xs mt-0.5">
            Activate or pause celebration banquet and party palace operations on-demand.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-3 px-4 rounded-2xl hover:bg-stone-50 transition">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-stone-900">
              Party Palace &amp; Venue Directory
            </p>
            <p className="text-xs text-stone-500 max-w-xl leading-relaxed">
              When deactivated, the Party Palace navigation link is hidden from the header and public venue booking pages display an offline message.
            </p>
          </div>

          <div className="shrink-0 flex items-center">
            <button
              onClick={() => {
                const next = !palacesEnabled;
                setPalacesEnabled(next);
                handleToggle('is_party_palace_section_enabled', next, 'Party Palace module');
              }}
              disabled={updating}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-all duration-200 focus:outline-none ${
                palacesEnabled ? 'bg-amber-500' : 'bg-stone-200'
              } ${updating ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-200 ${
                  palacesEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* ── 2. Advertising & Brand Partner Controls ─────────────────────────── */}
      <div className="bg-white border border-stone-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="border-b border-stone-100 pb-4">
          <h2 className="font-serif text-xl font-light text-stone-900 flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-[#8A1F2D]" />
            Advertising &amp; Sponsor Placements
          </h2>
          <p className="text-stone-400 text-xs mt-0.5">
            Master switches for commercial sponsorships, vendor showcases, and spotlight banners.
          </p>
        </div>

        <div className="space-y-4 divide-y divide-stone-100">
          {/* Master Ad Engine */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 px-4 rounded-2xl hover:bg-stone-50 transition">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-stone-900 flex items-center gap-2">
                <span>📢</span> Advertising Engine (Master Switch)
              </p>
              <p className="text-xs text-stone-500 max-w-xl leading-relaxed">
                When deactivated, all sponsor banners, vendor showcases, and promoted spotlights across the entire website will be instantly hidden.
              </p>
            </div>

            <button
              onClick={() => {
                const next = !adsEnabled;
                setAdsEnabled(next);
                handleToggle('is_ads_enabled', next, 'Global Advertising system');
              }}
              disabled={updating}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-all duration-200 focus:outline-none ${
                adsEnabled ? 'bg-emerald-600' : 'bg-stone-200'
              } ${updating ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-200 ${
                  adsEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Party Palace Vendor Showcase */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 px-4 rounded-2xl hover:bg-stone-50 transition">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-stone-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#C49A45]" />
                Party Palace Celebration Vendor Showcase
              </p>
              <p className="text-xs text-stone-500 max-w-xl leading-relaxed">
                Controls the "Recommended Wedding &amp; Event Partners" section on Party Palace detail pages (/hotels/[slug]), including 1-click WhatsApp lead buttons.
              </p>
            </div>

            <button
              onClick={() => {
                const next = !vendorShowcaseEnabled;
                setVendorShowcaseEnabled(next);
                handleToggle('is_party_palace_vendors_enabled', next, 'Party Palace Vendor Showcase');
              }}
              disabled={updating || !adsEnabled}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-all duration-200 focus:outline-none ${
                vendorShowcaseEnabled && adsEnabled ? 'bg-emerald-600' : 'bg-stone-200'
              } ${updating || !adsEnabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-200 ${
                  vendorShowcaseEnabled && adsEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Promoted Venues Spotlight */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 px-4 rounded-2xl hover:bg-stone-50 transition">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-stone-900 flex items-center gap-2">
                <span>★</span> Promoted Party Palace Spotlight
              </p>
              <p className="text-xs text-stone-500 max-w-xl leading-relaxed">
                Controls the featured celebration partner spotlight banner at the top of the Party Palace catalog (/hotels).
              </p>
            </div>

            <button
              onClick={() => {
                const next = !promotedVenuesEnabled;
                setPromotedVenuesEnabled(next);
                handleToggle('is_promoted_venues_enabled', next, 'Promoted Venues Spotlight');
              }}
              disabled={updating || !adsEnabled}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-all duration-200 focus:outline-none ${
                promotedVenuesEnabled && adsEnabled ? 'bg-emerald-600' : 'bg-stone-200'
              } ${updating || !adsEnabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-200 ${
                  promotedVenuesEnabled && adsEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Voting Campaign Sponsors */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 px-4 rounded-2xl hover:bg-stone-50 transition">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-stone-900 flex items-center gap-2">
                <Award className="w-4 h-4 text-[#C49A45]" />
                Voting Campaign Title Sponsors
              </p>
              <p className="text-xs text-stone-500 max-w-xl leading-relaxed">
                Controls the co-branded title sponsor banner on voting pages (/voting/[slug]) above the contestant ballot.
              </p>
            </div>

            <button
              onClick={() => {
                const next = !votingSponsorsEnabled;
                setVotingSponsorsEnabled(next);
                handleToggle('is_voting_sponsors_enabled', next, 'Voting Title Sponsors');
              }}
              disabled={updating || !adsEnabled}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-all duration-200 focus:outline-none ${
                votingSponsorsEnabled && adsEnabled ? 'bg-emerald-600' : 'bg-stone-200'
              } ${updating || !adsEnabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-200 ${
                  votingSponsorsEnabled && adsEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Google AdSense Display Network */}
          <div className="pt-4 px-4 rounded-2xl hover:bg-stone-50 transition space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-stone-900 flex items-center gap-2">
                  <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] font-bold">G</span>
                  Google AdSense Display Ads
                </p>
                <p className="text-xs text-stone-500 max-w-xl leading-relaxed">
                  Controls automated Google display units across public catalogs and footers. Ad units are strictly isolated from checkout and admin portals.
                </p>
              </div>

              <button
                onClick={() => {
                  const next = !adsenseEnabled;
                  setAdsenseEnabled(next);
                  handleToggle('is_google_adsense_enabled', next, 'Google AdSense');
                }}
                disabled={updating || !adsEnabled}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-all duration-200 focus:outline-none ${
                  adsenseEnabled && adsEnabled ? 'bg-emerald-600' : 'bg-stone-200'
                } ${updating || !adsEnabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-200 ${
                    adsenseEnabled && adsEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <form onSubmit={handleSaveAdsense} className="bg-stone-50 border border-stone-200/80 rounded-xl p-3.5 space-y-2">
              <label className="block text-xs font-medium text-stone-700">
                Google AdSense Publisher ID
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  placeholder="ca-pub-XXXXXXXXXXXXXXXX"
                  value={adsenseClientId}
                  onChange={(e) => setAdsenseClientId(e.target.value)}
                  className="flex-1 text-xs px-3 py-2 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45] bg-white font-mono"
                />
                <button
                  type="submit"
                  disabled={savingAdsense}
                  className="btn-resort-primary text-xs uppercase tracking-wider shrink-0 inline-flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingAdsense ? 'Saving...' : 'Save Publisher ID'}
                </button>
              </div>
              <p className="text-[11px] text-stone-500">
                Matches the authorized publisher entry inside <code className="bg-stone-200/70 px-1 py-0.5 rounded text-[10px] font-mono">public/ads.txt</code>.
              </p>
            </form>
          </div>
        </div>
      </div>

      {/* ── 3. Promotional Pop-up Ad & Announcement Modal ─────────────────── */}
      <div className="bg-white border border-stone-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-100 pb-4">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-2xl bg-amber-50 text-amber-700 border border-amber-200/60 inline-flex shrink-0">
              <Megaphone className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-serif text-xl font-light text-stone-900">
                Website Pop-up Ad &amp; Promotional Modal
              </h2>
              <p className="text-stone-400 text-xs mt-0.5">
                Commercial pop-up overlay presented to visitors landing on the platform.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-stone-600">
              {promoEnabled ? 'Active' : 'Disabled'}
            </span>
            <button
              type="button"
              onClick={() => handleTogglePromoActive(!promoEnabled)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-all duration-200 focus:outline-none ${
                promoEnabled ? 'bg-emerald-600' : 'bg-stone-200'
              } cursor-pointer`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-200 ${
                  promoEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Source Mode Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider">
            Pop-up Content Mode
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => setPromoMode('custom')}
              className={`p-3.5 rounded-2xl border text-left transition-all ${
                promoMode === 'custom'
                  ? 'border-amber-400 bg-amber-50/60 ring-2 ring-amber-400/20 text-stone-900'
                  : 'border-stone-200 hover:border-stone-300 text-stone-600 bg-white'
              }`}
            >
              <div className="flex items-center gap-2 font-medium text-xs mb-1 text-stone-900">
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                Custom Pop-up Ad
              </div>
              <p className="text-[11px] text-stone-500 leading-snug">
                Upload custom banner image, headline, discount tag, and call-to-action button.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setPromoMode('ad_campaign')}
              className={`p-3.5 rounded-2xl border text-left transition-all ${
                promoMode === 'ad_campaign'
                  ? 'border-amber-400 bg-amber-50/60 ring-2 ring-amber-400/20 text-stone-900'
                  : 'border-stone-200 hover:border-stone-300 text-stone-600 bg-white'
              }`}
            >
              <div className="flex items-center gap-2 font-medium text-xs mb-1 text-stone-900">
                <Megaphone className="w-3.5 h-3.5 text-blue-600" />
                Commercial Sponsor Ad
              </div>
              <p className="text-[11px] text-stone-500 leading-snug">
                Dynamically displays active campaigns from the <span className="font-semibold text-stone-700">Ads Console</span> with placement <span className="font-mono text-[10px]">popup_modal</span>.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setPromoMode('featured_event')}
              className={`p-3.5 rounded-2xl border text-left transition-all ${
                promoMode === 'featured_event'
                  ? 'border-amber-400 bg-amber-50/60 ring-2 ring-amber-400/20 text-stone-900'
                  : 'border-stone-200 hover:border-stone-300 text-stone-600 bg-white'
              }`}
            >
              <div className="flex items-center gap-2 font-medium text-xs mb-1 text-stone-900">
                <Building className="w-3.5 h-3.5 text-emerald-600" />
                Featured Event Spotlight
              </div>
              <p className="text-[11px] text-stone-500 leading-snug">
                Automatically showcases the highest-priority active festival or concert marked as Featured.
              </p>
            </button>
          </div>
        </div>

        {/* Custom Ad Form (When Mode is 'custom') */}
        {promoMode === 'custom' && (
          <form onSubmit={handleSavePromo} className="space-y-5 pt-2">
            {/* Banner Image Upload with Cloudinary */}
            <div className="bg-stone-50/70 border border-stone-200/80 rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider">
                  Pop-up Banner Image *
                </label>
                <span className="text-[11px] text-stone-400">PNG, JPG, WEBP (Max 5MB)</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                <div className="md:col-span-2 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-2 border border-stone-300 bg-white hover:bg-stone-50 px-4 py-2.5 rounded-xl text-xs font-semibold text-stone-700 shadow-sm transition">
                      <UploadCloud className="w-4 h-4 text-amber-600" />
                      <span>{uploadingPromoImage ? 'Uploading to Cloudinary...' : 'Upload Image File'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePromoImageUpload}
                        disabled={uploadingPromoImage}
                        className="hidden"
                      />
                    </label>

                    {uploadingPromoImage && (
                      <span className="text-xs text-amber-600 animate-pulse font-medium">
                        Uploading asset...
                      </span>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-stone-500 mb-1">
                      Or paste direct image URL:
                    </label>
                    <input
                      type="url"
                      value={promoImageUrl}
                      onChange={(e) => setPromoImageUrl(e.target.value)}
                      placeholder="https://images.unsplash.com/... or https://res.cloudinary.com/..."
                      className="w-full text-xs px-3.5 py-2.5 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45] bg-white font-mono"
                    />
                  </div>
                </div>

                {/* Preview Thumbnail */}
                <div className="w-full h-36 rounded-xl border border-stone-200 bg-stone-100 overflow-hidden relative group flex items-center justify-center">
                  {promoImageUrl ? (
                    <>
                      <img
                        src={promoImageUrl}
                        alt="Promo preview"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setPromoImageUrl('')}
                        title="Remove image"
                        className="absolute top-2 right-2 p-1.5 rounded-full bg-black/70 hover:bg-black text-white text-xs opacity-0 group-hover:opacity-100 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <div className="text-center p-3">
                      <UploadCloud className="w-6 h-6 text-stone-300 mx-auto mb-1" />
                      <span className="text-[10px] text-stone-400 font-medium">No banner uploaded</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Ad Copy & Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Header Badge / Tag
                </label>
                <input
                  type="text"
                  value={promoBadge}
                  onChange={(e) => setPromoBadge(e.target.value)}
                  placeholder="e.g. Featured Celebration, Special Promotion"
                  className="w-full text-xs px-3.5 py-2.5 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Category / Sub-headline
                </label>
                <input
                  type="text"
                  value={promoCategory}
                  onChange={(e) => setPromoCategory(e.target.value)}
                  placeholder="e.g. Nepal Mega Event, Limited Offer"
                  className="w-full text-xs px-3.5 py-2.5 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Headline Title *
              </label>
              <input
                type="text"
                required
                value={promoTitle}
                onChange={(e) => setPromoTitle(e.target.value)}
                placeholder="e.g. Nepal Spring Music & Food Festival"
                className="w-full text-sm font-medium px-3.5 py-2.5 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Description / Promotional Copy
              </label>
              <textarea
                rows={3}
                value={promoDescription}
                onChange={(e) => setPromoDescription(e.target.value)}
                placeholder="Describe the offer, dates, venue, or ticket perks..."
                className="w-full text-xs px-3.5 py-2.5 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Button Call-to-Action (CTA) Text
                </label>
                <input
                  type="text"
                  value={promoCtaText}
                  onChange={(e) => setPromoCtaText(e.target.value)}
                  placeholder="e.g. Explore Event Passes →"
                  className="w-full text-xs px-3.5 py-2.5 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Button Target URL (Internal or External)
                </label>
                <input
                  type="text"
                  value={promoCtaLink}
                  onChange={(e) => setPromoCtaLink(e.target.value)}
                  placeholder="e.g. /events, /shop, or https://..."
                  className="w-full text-xs px-3.5 py-2.5 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45] font-mono"
                />
              </div>
            </div>

            <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100">
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-stone-700 bg-stone-100 hover:bg-stone-200 border border-stone-200 transition"
              >
                <Eye className="w-3.5 h-3.5 text-stone-600" />
                Live Preview Pop-up
              </button>

              <button
                type="submit"
                disabled={savingPromo}
                className="btn-resort-primary text-xs uppercase tracking-wider inline-flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                {savingPromo ? 'Saving Settings...' : 'Save Pop-up Ad Settings'}
              </button>
            </div>
          </form>
        )}

        {promoMode === 'ad_campaign' && (
          <div className="bg-stone-50 border border-stone-200 rounded-2xl p-5 space-y-3">
            <p className="text-xs text-stone-600 leading-relaxed">
              In this mode, the website modal will dynamically serve scheduled ads from the{' '}
              <a href="/admin/ads" className="text-amber-700 font-semibold underline underline-offset-2">
                Ads &amp; Sponsors Console
              </a>{' '}
              with placement <code className="bg-stone-200 px-1 py-0.5 rounded text-[11px] font-mono">popup_modal</code>.
            </p>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => handleSavePromo()}
                disabled={savingPromo}
                className="btn-resort-primary text-xs uppercase tracking-wider inline-flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                {savingPromo ? 'Saving...' : 'Save Mode Selection'}
              </button>
            </div>
          </div>
        )}

        {promoMode === 'featured_event' && (
          <div className="bg-stone-50 border border-stone-200 rounded-2xl p-5 space-y-3">
            <p className="text-xs text-stone-600 leading-relaxed">
              In this mode, the website modal will automatically pull and display the highest-priority active event flagged as{' '}
              <span className="font-semibold text-stone-800">Featured</span> in{' '}
              <a href="/admin/events" className="text-amber-700 font-semibold underline underline-offset-2">
                Events Console
              </a>.
            </p>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => handleSavePromo()}
                disabled={savingPromo}
                className="btn-resort-primary text-xs uppercase tracking-wider inline-flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                {savingPromo ? 'Saving...' : 'Save Mode Selection'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── 4. E-Commerce & Shipping Configuration ─────────────────────────── */}
      <div className="bg-white border border-stone-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="border-b border-stone-100 pb-4">
          <h2 className="font-serif text-xl font-light text-stone-900 flex items-center gap-2">
            <Truck className="w-5 h-5 text-stone-700" />
            E-Commerce Shipping &amp; Delivery Thresholds
          </h2>
          <p className="text-stone-400 text-xs mt-0.5">
            Configure delivery fees across Nepal for official merchandise and artisan shop orders.
          </p>
        </div>

        <form onSubmit={handleSaveShipping} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Standard Shipping Fee (NPR)
              </label>
              <input
                type="number"
                min="0"
                value={shippingFee}
                onChange={(e) => setShippingFee(Number(e.target.value))}
                className="w-full text-xs px-3 py-2 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45]"
              />
              <span className="text-[10px] text-stone-400">Default delivery fee charged at checkout</span>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Free Delivery Threshold (NPR)
              </label>
              <input
                type="number"
                min="0"
                value={freeShippingThreshold}
                onChange={(e) => setFreeShippingThreshold(Number(e.target.value))}
                className="w-full text-xs px-3 py-2 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45]"
              />
              <span className="text-[10px] text-stone-400">Orders above this amount qualify for free shipping</span>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={savingShipping}
              className="btn-resort-primary text-xs uppercase tracking-wider inline-flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              {savingShipping ? 'Saving...' : 'Save Shipping Settings'}
            </button>
          </div>
        </form>
      </div>

      {/* ── Pop-up Preview Simulation Modal ──────────────────────────────── */}
      <AnimatePresence>
        {previewOpen && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 sm:p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPreviewOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            />

            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              className="relative w-full max-w-[480px] bg-[#FAF8F5] border border-[#E6E1D8] shadow-2xl z-10 overflow-hidden rounded-[2px]"
            >
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="absolute top-3 right-3 z-20 w-8 h-8 flex items-center justify-center bg-black/50 hover:bg-black/80 text-white transition rounded-full text-sm"
              >
                ✕
              </button>

              <div className="relative h-56 w-full overflow-hidden bg-stone-900">
                {promoImageUrl ? (
                  <img
                    src={promoImageUrl}
                    alt={promoTitle}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-stone-500 text-xs">
                    No image provided
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0E0F12]/80 via-transparent to-black/20" />
                <div className="absolute bottom-3 left-5">
                  <span className="text-[10px] tracking-[0.24em] uppercase font-semibold text-[#DFBF7A]">
                    {promoCategory}
                  </span>
                </div>
              </div>

              <div className="p-6 sm:p-8 text-center bg-[#FAF8F5]">
                <span className="text-[10px] uppercase tracking-[0.22em] font-medium text-[#8A1F2D] block mb-2">
                  {promoBadge}
                </span>
                <h3 className="font-serif text-2xl sm:text-3xl font-light text-[#181716] leading-tight mb-3">
                  {promoTitle}
                </h3>
                <p className="text-stone-600 text-xs sm:text-sm leading-relaxed mb-6 font-light max-w-sm mx-auto line-clamp-3">
                  {promoDescription}
                </p>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                  <div className="w-full sm:w-auto btn-resort-primary text-center pointer-events-none cursor-default">
                    {promoCtaText}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewOpen(false)}
                    className="w-full sm:w-auto text-xs text-stone-500 hover:text-stone-900 tracking-wider uppercase font-medium py-2 px-3 transition"
                  >
                    Close Preview
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
