'use client';

import { useEffect, useState, useCallback } from 'react';
import { toast } from 'sonner';
import { adminApi } from '@/lib/api';
import type { AdCampaign } from '@/types';
import {
  Megaphone,
  Plus,
  Search,
  Eye,
  MousePointerClick,
  MessageCircle,
  Calendar,
  CheckCircle2,
  XCircle,
  Edit2,
  Trash2,
  Sparkles,
  ExternalLink,
  UploadCloud,
  X,
} from '@/lib/icons';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import EmptyState from '@/components/shared/EmptyState';

const PLACEMENTS = [
  { label: 'All Placements', value: 'all' },
  { label: 'Homepage Top Billboard (PAID ADVT.)', value: 'homepage_billboard' },
  { label: 'Party Palace Vendor', value: 'palace_vendor' },
  { label: 'Promoted Venue Spotlight', value: 'palace_boost' },
  { label: 'Voting Sponsor Banner', value: 'voting_sponsor' },
  { label: 'Event Hero Billboard', value: 'event_hero' },
  { label: 'Ticket / Booking Voucher', value: 'ticket_voucher' },
  { label: 'Global Announcement Bar', value: 'global_topbar' },
  { label: 'Website Pop-up Modal Ad', value: 'popup_modal' },
];

const VENDOR_CATEGORIES = [
  { label: 'None / General Sponsor', value: '' },
  { label: 'Wedding Photography', value: 'photography' },
  { label: 'Bridal Makeup & Salon', value: 'bridal_makeup' },
  { label: 'Stage & Flower Decoration', value: 'decoration' },
  { label: 'Music, Sound & DJ', value: 'music_dj' },
  { label: 'Catering & Beverages', value: 'catering_liquor' },
  { label: 'Jewelry & Bridal Wear', value: 'jewelry_attire' },
  { label: 'Celebration Cakes & Bakery', value: 'cake_bakery' },
  { label: 'Other Specialization', value: 'other' },
];

export default function AdminAdsPage() {
  const [ads, setAds] = useState<AdCampaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [placementFilter, setPlacementFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [analytics, setAnalytics] = useState({
    total_campaigns: 0,
    active_campaigns: 0,
    total_impressions: 0,
    total_clicks: 0,
    total_leads: 0,
  });

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAd, setEditingAd] = useState<AdCampaign | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form State
  const [title, setTitle] = useState('');
  const [advertiserName, setAdvertiserName] = useState('');
  const [placement, setPlacement] = useState('palace_vendor');
  const [vendorCategory, setVendorCategory] = useState('photography');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [badgeLabel, setBadgeLabel] = useState('Featured Partner');
  const [targetUrl, setTargetUrl] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [discountCode, setDiscountCode] = useState('');
  const [priceStartingFrom, setPriceStartingFrom] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [priority, setPriority] = useState(1);
  const [isActive, setIsActive] = useState(true);

  // Delete Dialog
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchAds = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.listAds({
        placement: placementFilter,
        search: searchQuery || undefined,
      });
      setAds(res.data.ads || []);
      if (res.data.analytics) {
        setAnalytics(res.data.analytics);
      }
    } catch (err: any) {
      console.error('Failed to fetch ads:', err);
      toast.error(err?.response?.data?.detail || 'Failed to fetch advertising campaigns.');
    } finally {
      setLoading(false);
    }
  }, [placementFilter, searchQuery]);

  useEffect(() => {
    fetchAds();
  }, [fetchAds]);

  const openCreateModal = () => {
    setEditingAd(null);
    setTitle('');
    setAdvertiserName('');
    setPlacement('palace_vendor');
    setVendorCategory('photography');
    setDescription('');
    setImageUrl('');
    setBadgeLabel('Featured Partner');
    setTargetUrl('');
    setWhatsappNumber('');
    setPhoneNumber('');
    setDiscountCode('');
    setPriceStartingFrom('');
    const now = new Date();
    const nextMonth = new Date();
    nextMonth.setDate(now.getDate() + 30);
    setStartDate(now.toISOString().split('T')[0]);
    setEndDate(nextMonth.toISOString().split('T')[0]);
    setPriority(1);
    setIsActive(true);
    setModalOpen(true);
  };

  const openEditModal = (ad: AdCampaign) => {
    setEditingAd(ad);
    setTitle(ad.title);
    setAdvertiserName(ad.advertiser_name);
    setPlacement(ad.placement);
    setVendorCategory(ad.vendor_category || '');
    setDescription(ad.description || '');
    setImageUrl(ad.image_url);
    setBadgeLabel(ad.badge_label || 'Featured Partner');
    setTargetUrl(ad.target_url || '');
    setWhatsappNumber(ad.whatsapp_number || '');
    setPhoneNumber(ad.phone_number || '');
    setDiscountCode(ad.discount_code || '');
    setPriceStartingFrom(ad.price_starting_from ? String(ad.price_starting_from) : '');
    setStartDate(ad.start_date ? new Date(ad.start_date).toISOString().split('T')[0] : '');
    setEndDate(ad.end_date ? new Date(ad.end_date).toISOString().split('T')[0] : '');
    setPriority(ad.priority || 1);
    setIsActive(ad.is_active);
    setModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const res = await adminApi.uploadImage(file, 'ad');
      if (res.data?.url) {
        setImageUrl(res.data.url);
        toast.success('Banner uploaded to Cloudinary!');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to upload image.');
      console.error(err);
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !advertiserName.trim() || !imageUrl.trim() || !startDate || !endDate) {
      return toast.error('Please fill in Title, Advertiser Name, Image, and Date range.');
    }

    setSaving(true);
    try {
      const payload = {
        title,
        advertiser_name: advertiserName,
        placement,
        vendor_category: placement === 'palace_vendor' ? vendorCategory || null : null,
        description: description.trim() || null,
        image_url: imageUrl,
        badge_label: badgeLabel.trim() || 'Featured Partner',
        target_url: targetUrl.trim() || null,
        whatsapp_number: whatsappNumber.trim() || null,
        phone_number: phoneNumber.trim() || null,
        discount_code: discountCode.trim() || null,
        price_starting_from: priceStartingFrom ? parseFloat(priceStartingFrom) : null,
        start_date: new Date(startDate).toISOString(),
        end_date: new Date(endDate).toISOString(),
        is_active: isActive,
        priority: Number(priority) || 1,
      };

      if (editingAd) {
        const adId = editingAd.id ?? editingAd._id;
        await adminApi.updateAd(adId!, payload);
        toast.success('Ad campaign updated successfully!');
      } else {
        await adminApi.createAd(payload);
        toast.success('Ad campaign created successfully!');
      }
      setModalOpen(false);
      fetchAds();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to save ad campaign.');
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (ad: AdCampaign) => {
    const adId = ad.id ?? ad._id;
    if (!adId) return;
    try {
      await adminApi.updateAd(adId, { is_active: !ad.is_active });
      toast.success(ad.is_active ? 'Campaign paused' : 'Campaign activated');
      fetchAds();
    } catch (err: any) {
      toast.error('Failed to toggle status');
    }
  };

  const handleDelete = async () => {
    if (!deletingId) return;
    try {
      await adminApi.deleteAd(deletingId);
      toast.success('Campaign deleted successfully');
      setDeletingId(null);
      fetchAds();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to delete ad campaign.');
    }
  };

  return (
    <div className="space-y-8">
      {/* ── Top Header ──────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-stone-200">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-[#8A1F2D] font-semibold mb-1">
            <Megaphone className="w-4 h-4" />
            Monetization &amp; Brand Partnerships
          </div>
          <h1 className="font-serif text-3xl font-light text-[#181716]">
            Ads &amp; Celebration Partners
          </h1>
          <p className="text-stone-500 text-sm mt-0.5">
            Manage recommended wedding vendors, promoted party palace spots, and voting title sponsors.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="btn-resort-primary text-xs uppercase tracking-wider inline-flex items-center gap-2 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Create Ad Campaign
        </button>
      </div>

      {/* ── Analytics KPI Cards ────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
          <span className="text-xs text-stone-500 font-medium block">Total Ads</span>
          <span className="font-serif text-2xl font-light text-[#181716] mt-1 block">
            {analytics.total_campaigns}
          </span>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
          <span className="text-xs text-stone-500 font-medium block">Active Now</span>
          <span className="font-serif text-2xl font-light text-emerald-600 mt-1 block">
            {analytics.active_campaigns}
          </span>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
          <span className="text-xs text-stone-500 font-medium flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-stone-400" /> Impressions
          </span>
          <span className="font-serif text-2xl font-light text-[#181716] mt-1 block">
            {analytics.total_impressions.toLocaleString()}
          </span>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
          <span className="text-xs text-stone-500 font-medium flex items-center gap-1.5">
            <MousePointerClick className="w-3.5 h-3.5 text-stone-400" /> Web Clicks
          </span>
          <span className="font-serif text-2xl font-light text-[#181716] mt-1 block">
            {analytics.total_clicks.toLocaleString()}
          </span>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm col-span-2 md:col-span-1">
          <span className="text-xs text-stone-500 font-medium flex items-center gap-1.5 text-emerald-700">
            <MessageCircle className="w-3.5 h-3.5" /> WhatsApp Leads
          </span>
          <span className="font-serif text-2xl font-light text-emerald-700 mt-1 block">
            {analytics.total_leads.toLocaleString()}
          </span>
        </div>
      </div>

      {/* ── Filters & Search ────────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Placement tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {PLACEMENTS.map((p) => (
            <button
              key={p.value}
              onClick={() => setPlacementFilter(p.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                placementFilter === p.value
                  ? 'bg-[#181716] text-[#DFBF7A]'
                  : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search campaigns..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 text-xs bg-white border border-stone-200 rounded-lg outline-none focus:border-[#C49A45]"
          />
        </div>
      </div>

      {/* ── Campaigns Table ─────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-stone-400 text-xs">Loading campaigns...</div>
        ) : ads.length === 0 ? (
          <div className="p-12 text-center">
            <EmptyState
              icon={<Megaphone className="w-6 h-6 text-amber-600" />}
              title="No Ad Campaigns Found"
              description="Get started by creating a sponsored wedding vendor ad or a promoted party palace spotlight."
              actionLabel="Create Ad Campaign"
              onAction={openCreateModal}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50 text-stone-500 uppercase tracking-wider font-medium">
                  <th className="py-3.5 px-4">Campaign &amp; Advertiser</th>
                  <th className="py-3.5 px-4">Placement</th>
                  <th className="py-3.5 px-4">Schedule</th>
                  <th className="py-3.5 px-4 text-center">Impressions</th>
                  <th className="py-3.5 px-4 text-center">Clicks</th>
                  <th className="py-3.5 px-4 text-center">Leads (WhatsApp)</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-stone-700">
                {ads.map((ad) => {
                  const adId = ad.id ?? ad._id;
                  const isExpired = new Date(ad.end_date) < new Date();

                  return (
                    <tr key={adId} className="hover:bg-stone-50/70 transition-colors">
                      {/* Campaign / Image */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-lg bg-stone-100 overflow-hidden shrink-0 border border-stone-200">
                            <img src={ad.image_url} alt="" className="w-full h-full object-cover" />
                          </div>
                          <div>
                            <span className="font-medium text-stone-900 block">{ad.title}</span>
                            <span className="text-stone-400 text-[11px] block">{ad.advertiser_name}</span>
                            {ad.badge_label && (
                              <span className="inline-block mt-0.5 text-[9px] uppercase tracking-wider font-semibold text-[#8A1F2D] bg-[#8A1F2D]/10 px-1.5 py-0.2 rounded">
                                {ad.badge_label}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Placement */}
                      <td className="py-3.5 px-4">
                        <span className="font-mono text-[11px] bg-stone-100 text-stone-700 px-2 py-0.5 rounded">
                          {ad.placement}
                        </span>
                        {ad.vendor_category && (
                          <span className="block text-stone-400 text-[10px] mt-0.5 capitalize">
                            {ad.vendor_category.replace('_', ' ')}
                          </span>
                        )}
                      </td>

                      {/* Schedule */}
                      <td className="py-3.5 px-4 text-stone-500">
                        <div className="flex items-center gap-1 text-[11px]">
                          <Calendar className="w-3 h-3 text-stone-400" />
                          <span>{new Date(ad.start_date).toLocaleDateString()}</span>
                          <span>–</span>
                          <span>{new Date(ad.end_date).toLocaleDateString()}</span>
                        </div>
                        {isExpired && (
                          <span className="text-rose-600 text-[10px] font-medium block mt-0.5">
                            Expired
                          </span>
                        )}
                      </td>

                      {/* Telemetry */}
                      <td className="py-3.5 px-4 text-center font-mono">
                        {ad.impressions_count.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-center font-mono">
                        {ad.clicks_count.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-center font-mono font-medium text-emerald-700">
                        {ad.leads_count.toLocaleString()}
                      </td>

                      {/* Status toggle */}
                      <td className="py-3.5 px-4 text-center">
                        <button
                          onClick={() => handleToggleActive(ad)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-medium transition-colors ${
                            ad.is_active && !isExpired
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-stone-100 text-stone-500 hover:bg-stone-200'
                          }`}
                        >
                          {ad.is_active && !isExpired ? (
                            <>
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Active
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3 h-3 text-stone-400" /> Inactive
                            </>
                          )}
                        </button>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => openEditModal(ad)}
                            className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-lg transition-colors"
                            title="Edit Campaign"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setDeletingId(adId!)}
                            className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            title="Delete Campaign"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Create / Edit Modal ──────────────────────────────────────────────── */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-stone-200 overflow-hidden my-auto max-h-[92vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-4 sm:p-6 border-b border-stone-100 shrink-0">
              <h2 className="font-serif text-lg sm:text-xl font-light text-[#181716]">
                {editingAd ? 'Edit Ad Campaign' : 'Create New Ad Campaign'}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
              {/* Campaign Title & Advertiser */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Campaign Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Shree Krishna Wedding Photography"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Advertiser / Business Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Shree Krishna Studio"
                    value={advertiserName}
                    onChange={(e) => setAdvertiserName(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45]"
                  />
                </div>
              </div>

              {/* Placement & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Placement Real Estate *
                  </label>
                  <select
                    value={placement}
                    onChange={(e) => setPlacement(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45] bg-white"
                  >
                    <option value="homepage_billboard">Homepage Top Billboard (PAID ADVT.)</option>
                    <option value="palace_vendor">Party Palace Vendor (Detail Page)</option>
                    <option value="palace_boost">Promoted Venue Spotlight (Directory Page)</option>
                    <option value="voting_sponsor">Voting Campaign Title Sponsor</option>
                    <option value="event_hero">Events Billboard</option>
                    <option value="ticket_voucher">Ticket / Booking Confirmation</option>
                    <option value="global_topbar">Global Top Announcement Bar</option>
                    <option value="popup_modal">Website Pop-up Modal Ad</option>
                  </select>
                  {placement === 'homepage_billboard' && (
                    <p className="text-[11px] text-[#C49A45] mt-1.5 font-medium">
                      ★ Displayed at the very top of the homepage under the header. Recommended graphic: 1200×220px (Desktop), 640×200px (Mobile).
                    </p>
                  )}
                </div>

                {placement === 'palace_vendor' && (
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Vendor Category
                    </label>
                    <select
                      value={vendorCategory}
                      onChange={(e) => setVendorCategory(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45] bg-white"
                    >
                      {VENDOR_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Banner Image Upload (Cloudinary) */}
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Banner / Vendor Photo *
                </label>
                <div className="flex items-center gap-4">
                  {imageUrl ? (
                    <div className="w-24 h-16 rounded-xl overflow-hidden border border-stone-200 shrink-0 bg-stone-100">
                      <img src={imageUrl} alt="Preview" className="w-full h-full object-cover" />
                    </div>
                  ) : (
                    <div className="w-24 h-16 rounded-xl border border-dashed border-stone-300 flex items-center justify-center text-stone-400 shrink-0">
                      <UploadCloud className="w-5 h-5" />
                    </div>
                  )}

                  <div className="flex-1">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      disabled={uploadingImage}
                      className="text-xs text-stone-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-stone-100 file:text-stone-700 hover:file:bg-stone-200 cursor-pointer"
                    />
                    {uploadingImage && (
                      <span className="text-[11px] text-stone-400 block mt-1 animate-pulse">
                        Uploading to Cloudinary...
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Description / Offer Details
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Complete cinematic wedding package with candid photography, drone coverage, and pre-wedding shoot."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45]"
                />
              </div>

              {/* Conversion Actions: WhatsApp, Phone & Target URL */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    WhatsApp Number
                  </label>
                  <input
                    type="text"
                    placeholder="98XXXXXXXX"
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45]"
                  />
                  <span className="text-[10px] text-stone-400">Enables direct 1-click inquiry</span>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    placeholder="98XXXXXXXX"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Target URL
                  </label>
                  <input
                    type="url"
                    placeholder="https://..."
                    value={targetUrl}
                    onChange={(e) => setTargetUrl(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45]"
                  />
                </div>
              </div>

              {/* Pricing, Discount Code & Badge */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Starting Price (Rs.)
                  </label>
                  <input
                    type="number"
                    placeholder="e.g. 25000"
                    value={priceStartingFrom}
                    onChange={(e) => setPriceStartingFrom(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Discount / Promo Code
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. KRAZY10"
                    value={discountCode}
                    onChange={(e) => setDiscountCode(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Badge Label
                  </label>
                  <input
                    type="text"
                    placeholder="Featured Partner"
                    value={badgeLabel}
                    onChange={(e) => setBadgeLabel(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45]"
                  />
                </div>
              </div>

              {/* Dates & Priority */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    End Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Priority (1-10)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={priority}
                    onChange={(e) => setPriority(Number(e.target.value))}
                    className="w-full text-xs px-3 py-2 border border-stone-200 rounded-xl outline-none focus:border-[#C49A45]"
                  />
                </div>
              </div>

              {/* Active Toggle */}
              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="ad-is-active"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded text-[#8A1F2D] focus:ring-[#8A1F2D]"
                />
                <label htmlFor="ad-is-active" className="text-xs font-medium text-stone-700">
                  Campaign is Active immediately
                </label>
              </div>

              {/* Form Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-stone-600 hover:bg-stone-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingImage}
                  className="btn-resort-primary text-xs uppercase tracking-wider disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingAd ? 'Update Campaign' : 'Publish Campaign'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Confirm Delete Dialog ────────────────────────────────────────────── */}
      <ConfirmDialog
        isOpen={Boolean(deletingId)}
        title="Delete Ad Campaign"
        message="Are you sure you want to delete this advertising campaign? This will permanently remove its tracking history and stop displaying it across the platform."
        confirmText="Delete Campaign"
        isDestructive={true}
        onConfirm={handleDelete}
        onClose={() => setDeletingId(null)}
      />
    </div>
  );
}
