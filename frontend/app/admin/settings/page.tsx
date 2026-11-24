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
  Save,
} from '@/lib/icons';
import UrgentAlertEditor from '@/components/admin/UrgentAlertEditor';

export default function AdminSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  // Module Toggles
  const [palacesEnabled, setPalacesEnabled] = useState(true);
  const [adsEnabled, setAdsEnabled] = useState(true);
  const [vendorShowcaseEnabled, setVendorShowcaseEnabled] = useState(true);
  const [promotedVenuesEnabled, setPromotedVenuesEnabled] = useState(true);
  const [votingSponsorsEnabled, setVotingSponsorsEnabled] = useState(true);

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
        if (d.shipping_fee !== undefined) setShippingFee(d.shipping_fee);
        if (d.free_shipping_threshold !== undefined) setFreeShippingThreshold(d.free_shipping_threshold);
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
        <p className="text-stone-500 text-xs mt-0.5">
          Configure optional modules, platform monetization switches, and e-commerce delivery thresholds.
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
                When deactivated, all sponsor banners, vendor showcases, and pop-up ads across the entire website will be instantly hidden.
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

          {/* Website Pop-up Ad Pointer */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 px-4 rounded-2xl hover:bg-stone-50 transition">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-stone-900 flex items-center gap-2">
                <span>💬</span> Website Pop-up Ad (Home Modal)
              </p>
              <p className="text-xs text-stone-500 max-w-xl leading-relaxed">
                Managed directly in the <a href="/admin/ads" className="text-amber-700 font-semibold underline underline-offset-2">Ads &amp; Sponsors Console</a>. Simply create an ad with placement <code className="bg-stone-200 px-1 py-0.5 rounded text-[10px] font-mono">Website Pop-up Ad</code> to publish it immediately.
              </p>
            </div>
            <a
              href="/admin/ads"
              className="text-xs font-semibold px-3 py-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 transition shrink-0"
            >
              Manage in Ads Console →
            </a>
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
        </div>
      </div>

      {/* ── 3. E-Commerce & Shipping Configuration ─────────────────────────── */}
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

      {/* ── 4. Top Urgent Alert Bar Configuration ──────────────────────────── */}
      <UrgentAlertEditor />
    </div>
  );
}
