'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { adminApi, eventsApi } from '@/lib/api';
import type { AdCampaign } from '@/types';
import {
  Sparkles,
  Plus,
  Eye,
  MousePointerClick,
  Calendar,
  CheckCircle2,
  XCircle,
  Edit2,
  Trash2,
  ExternalLink,
  UploadCloud,
  X,
  ArrowRight,
} from '@/lib/icons';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import EmptyState from '@/components/shared/EmptyState';

export default function AdminPopupPage() {
  const [ads, setAds] = useState<AdCampaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [livePromo, setLivePromo] = useState<any>(null);
  const [interactiveTestOpen, setInteractiveTestOpen] = useState(false);

  // Form / Dialog state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAd, setEditingAd] = useState<AdCampaign | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form Fields
  const [title, setTitle] = useState('');
  const [badgeLabel, setBadgeLabel] = useState('Featured Celebration');
  const [categoryLabel, setCategoryLabel] = useState('Nepal Mega Event');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [ctaText, setCtaText] = useState('Explore Event Passes →');
  const [ctaLink, setCtaLink] = useState('/events');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [priority, setPriority] = useState(5);
  const [isActive, setIsActive] = useState(true);

  // Deletion Dialog
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Fetch campaigns with placement = 'popup_modal'
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [adsRes, liveRes] = await Promise.allSettled([
        adminApi.listAds({ placement: 'popup_modal' }),
        eventsApi.getPromoModal(),
      ]);

      if (adsRes.status === 'fulfilled') {
        setAds(adsRes.value.data.ads || []);
      }
      if (liveRes.status === 'fulfilled') {
        setLivePromo(liveRes.value.data || null);
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to load pop-up modal settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const safeFormatDate = (val?: string | Date): string => {
    if (!val) return '';
    if (typeof val === 'string') {
      const match = val.match(/^\d{4}-\d{2}-\d{2}/);
      if (match) return match[0];
    }
    try {
      const d = new Date(val);
      if (!isNaN(d.getTime())) return d.toISOString().split('T')[0];
    } catch {}
    return '';
  };

  const openCreateModal = () => {
    setEditingAd(null);
    setTitle('');
    setBadgeLabel('Featured');
    setCategoryLabel('');
    setDescription('');
    setImageUrl('');
    setCtaText('Get Tickets →');
    setCtaLink('/events');
    const today = new Date().toISOString().split('T')[0];
    const inThirtyDays = new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];
    setStartDate(today);
    setEndDate(inThirtyDays);
    setPriority(10);
    setIsActive(true);
    setModalOpen(true);
  };

  const openEditModal = (ad: AdCampaign) => {
    setEditingAd(ad);
    setTitle(ad.title || '');
    setBadgeLabel(ad.badge_label || 'Featured');
    setCategoryLabel(ad.advertiser_name || '');
    setDescription(ad.description || '');
    setImageUrl(ad.image_url || '');
    setCtaText(ad.cta_text || 'Get Tickets →');
    setCtaLink(ad.target_url || '/events');
    setStartDate(safeFormatDate(ad.start_date));
    setEndDate(safeFormatDate(ad.end_date));
    setPriority(ad.priority ?? 10);
    setIsActive(ad.is_active ?? true);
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
        toast.success('Image banner uploaded successfully!');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to upload image banner.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !imageUrl.trim() || !startDate || !endDate) {
      return toast.error('Please enter Title, Banner Image, and Date range.');
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        advertiser_name: categoryLabel.trim() || 'Featured Partner',
        placement: 'popup_modal',
        description: description.trim() || null,
        image_url: imageUrl.trim(),
        badge_label: badgeLabel.trim() || 'Featured',
        target_url: ctaLink.trim() || '/events',
        cta_text: ctaText.trim() || 'Learn More →',
        start_date: new Date(startDate + 'T00:00:00Z').toISOString(),
        end_date: new Date(endDate + 'T23:59:59Z').toISOString(),
        is_active: isActive,
        priority: Number(priority) || 1,
      };

      if (editingAd) {
        const adId = editingAd.id || editingAd._id;
        if (!adId) {
          throw new Error('Unable to find campaign ID for update');
        }
        await adminApi.updateAd(adId, payload);
        toast.success('Pop-up modal campaign updated successfully!');
      } else {
        await adminApi.createAd(payload);
        toast.success('Pop-up modal campaign created successfully!');
      }
      setModalOpen(false);
      setEditingAd(null);
      fetchData();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || err?.message || 'Failed to save pop-up campaign.');
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (ad: AdCampaign) => {
    const adId = ad.id || ad._id;
    if (!adId) return;
    try {
      await adminApi.updateAd(adId, { is_active: !ad.is_active });
      toast.success(ad.is_active ? 'Pop-up paused' : 'Pop-up activated');
      fetchData();
    } catch {
      toast.error('Failed to toggle status');
    }
  };

  const handleDelete = async () => {
    if (!deletingId) return;
    try {
      await adminApi.deleteAd(deletingId);
      toast.success('Pop-up campaign deleted');
      setDeletingId(null);
      fetchData();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to delete campaign');
    }
  };

  const totalImpressions = ads.reduce((acc, a) => acc + (a.impressions_count || 0), 0);
  const totalClicks = ads.reduce((acc, a) => acc + (a.clicks_count || 0), 0);
  const ctr = totalImpressions > 0 ? ((totalClicks / totalImpressions) * 100).toFixed(1) : '0.0';

  // Preview data to display in real time
  const previewItem = modalOpen
    ? {
        badge: badgeLabel || 'Featured',
        category_label: categoryLabel || '',
        title: title || 'Pop-up Preview',
        description: description || '',
        image_url: imageUrl || '',
        cta_text: ctaText || 'Get Tickets →',
        cta_link: ctaLink || '/events',
      }
    : livePromo && livePromo.is_enabled !== false
    ? {
        badge: livePromo.badge || 'Featured',
        category_label: livePromo.category_label || '',
        title: livePromo.title || '',
        description: livePromo.description || '',
        image_url: livePromo.image_url || '',
        cta_text: livePromo.cta_text || 'Get Tickets →',
        cta_link: livePromo.cta_link || '/events',
      }
    : null;

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-8">
      {/* ── Top Header ──────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-stone-200">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-[#8A1F2D] font-semibold mb-1">
            <Sparkles size={14} />
            <span>Site Promotion System</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl text-stone-900 tracking-tight">
            Website Pop-up Modal
          </h1>
          <p className="text-stone-500 text-sm mt-1">
            Configure the commercial or featured pop-up overlay shown to visitors 1.8s after landing on the website.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setInteractiveTestOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-stone-300 bg-white text-stone-700 hover:bg-stone-50 text-sm font-medium transition-colors shadow-sm"
          >
            <Eye size={15} />
            Test Live Modal
          </button>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#8A1F2D] text-white hover:bg-[#721925] text-sm font-medium transition-colors shadow-sm"
          >
            <Plus size={16} />
            New Pop-up Campaign
          </button>
        </div>
      </div>

      {/* ── Stats Strip ─────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-stone-200/80 shadow-sm">
          <div className="flex items-center justify-between text-stone-500 text-xs font-medium uppercase tracking-wider mb-2">
            <span>Live Serving</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          </div>
          <p className="text-sm font-medium text-stone-900 truncate">
            {livePromo?.is_enabled === false
              ? '⏸ None Active'
              : livePromo?.items && livePromo.items.length > 1
              ? `🎠 ${livePromo.items.length} Sliding Banners`
              : livePromo?.source === 'ad_campaign'
              ? '📢 Custom Campaign'
              : livePromo?.source === 'featured_event'
              ? '🎟 Featured Event'
              : '⏸ None Active'}
          </p>
          <p className="text-[11px] text-stone-400 mt-1 truncate">
            {livePromo?.items && livePromo.items.length > 1
              ? `${livePromo.items.length} active pop-ups rotating every 5s`
              : livePromo?.title || 'None'}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-stone-200/80 shadow-sm">
          <div className="text-stone-500 text-xs font-medium uppercase tracking-wider mb-2">
            Total Campaigns
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-stone-900">{ads.length}</span>
            <span className="text-xs text-stone-500">
              ({ads.filter((a) => a.is_active).length} active)
            </span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-stone-200/80 shadow-sm">
          <div className="flex items-center gap-1.5 text-stone-500 text-xs font-medium uppercase tracking-wider mb-2">
            <Eye size={13} />
            <span>Impressions</span>
          </div>
          <div className="text-2xl font-semibold text-stone-900">{totalImpressions.toLocaleString()}</div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-stone-200/80 shadow-sm">
          <div className="flex items-center gap-1.5 text-stone-500 text-xs font-medium uppercase tracking-wider mb-2">
            <MousePointerClick size={13} />
            <span>Clicks & CTR</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-stone-900">{totalClicks.toLocaleString()}</span>
            <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">
              {ctr}% CTR
            </span>
          </div>
        </div>
      </div>

      {/* ── Main Layout: Campaigns Table + Realtime Live Mockup ─────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Campaigns List */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg text-stone-900">Configured Pop-ups</h2>
            <span className="text-xs text-stone-500 font-sans">
              Highest priority active popup takes precedence
            </span>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div key={i} className="h-32 bg-white rounded-2xl border border-stone-200 animate-pulse" />
              ))}
            </div>
          ) : ads.length === 0 ? (
            <div className="bg-white rounded-2xl border border-stone-200 p-8">
              <EmptyState
                icon="📢"
                title="No Pop-up Campaigns Configured"
                description="Currently, the website automatically falls back to the top featured event or default spring festival. Create a dedicated pop-up campaign to take full control!"
                actionLabel="Create Pop-up Campaign"
                onAction={openCreateModal}
              />
            </div>
          ) : (
            <div className="space-y-3">
              {ads.map((ad) => {
                const adId = ad.id ?? ad._id;
                const now = new Date();
                const start = new Date(ad.start_date);
                const end = new Date(ad.end_date);
                const isWithinDates = now >= start && now <= end;
                const isCurrentlyServing = ad.is_active && isWithinDates;

                return (
                  <div
                    key={adId}
                    className={`p-4 rounded-2xl bg-white border transition-all duration-200 ${
                      isCurrentlyServing
                        ? 'border-emerald-300 shadow-md ring-1 ring-emerald-400/20'
                        : 'border-stone-200 hover:border-stone-300 shadow-sm'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row gap-4">
                      {/* Image Thumbnail */}
                      <div className="w-full sm:w-28 h-24 rounded-xl overflow-hidden bg-stone-900 shrink-0 relative">
                        <img
                          src={ad.image_url}
                          alt={ad.title}
                          className="w-full h-full object-cover"
                        />
                        {isCurrentlyServing && (
                          <span className="absolute top-1.5 left-1.5 text-[9px] uppercase tracking-wider font-bold bg-emerald-600 text-white px-1.5 py-0.5 rounded shadow">
                            Live
                          </span>
                        )}
                      </div>

                      {/* Info Details */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[10px] uppercase tracking-wider font-semibold text-[#8A1F2D] block">
                              {ad.badge_label || 'Featured Celebration'} • {ad.advertiser_name}
                            </span>
                            <h3 className="font-serif text-base font-medium text-stone-900 truncate">
                              {ad.title}
                            </h3>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditModal(ad);
                              }}
                              className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-lg transition-colors"
                              title="Edit"
                            >
                              <Edit2 size={15} />
                            </button>
                            <button
                              onClick={() => setDeletingId(adId!)}
                              className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              title="Delete"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>

                        {ad.description && (
                          <p className="text-xs text-stone-500 line-clamp-2 mt-1">
                            {ad.description}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500 mt-3 pt-2.5 border-t border-stone-100">
                          <span className="flex items-center gap-1">
                            <Calendar size={12} className="text-stone-400" />
                            {new Date(ad.start_date).toLocaleDateString()} — {new Date(ad.end_date).toLocaleDateString()}
                          </span>
                          <span className="text-stone-300">•</span>
                          <span>Priority: <strong className="text-stone-700 font-medium">{ad.priority}</strong></span>
                          <span className="text-stone-300">•</span>
                          <span>👁 {ad.impressions_count || 0} views</span>
                          <span className="text-stone-300">•</span>
                          <span>🖱 {ad.clicks_count || 0} clicks</span>

                          <div className="ml-auto">
                            <button
                              onClick={() => handleToggleActive(ad)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors ${
                                ad.is_active
                                  ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                  : 'bg-stone-100 text-stone-500 hover:bg-stone-200'
                              }`}
                            >
                              {ad.is_active ? (
                                <>
                                  <CheckCircle2 size={12} /> Active
                                </>
                              ) : (
                                <>
                                  <XCircle size={12} /> Paused
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Realtime Live Visual Mockup */}
        <div className="lg:col-span-5 sticky top-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg text-stone-900">Real-Time Visitor Preview</h2>
            <span className="text-[11px] font-medium text-stone-500 uppercase tracking-wider">
              Exact Replica
            </span>
          </div>

          <div className="bg-stone-900/90 rounded-2xl p-4 sm:p-6 shadow-xl border border-stone-800 backdrop-blur-sm">
            <p className="text-[11px] text-amber-300/80 uppercase tracking-widest font-semibold mb-3 text-center">
              ✦ Modal Display On Website ✦
            </p>

            {previewItem ? (
              <div className="w-full max-w-[380px] mx-auto bg-[#FAF8F5] border border-[#E6E1D8] shadow-2xl rounded-2xl overflow-hidden flex flex-col text-left">
                {/* Simulated Close Button */}
                <div className="relative">
                  <div className="absolute top-2.5 right-2.5 z-10 w-6 h-6 flex items-center justify-center bg-black/60 text-white text-[11px] rounded-full">
                    ✕
                  </div>

                  {/* Image Banner */}
                  <div className="relative w-full bg-stone-950 overflow-hidden flex items-center justify-center">
                    {previewItem.image_url ? (
                      <img
                        src={previewItem.image_url}
                        alt={previewItem.title}
                        className="w-full max-h-48 object-contain mx-auto block"
                      />
                    ) : (
                      <div className="h-32 w-full flex items-center justify-center text-stone-500 text-xs">
                        No image uploaded
                      </div>
                    )}
                  </div>
                </div>

                {/* Content */}
                <div className="p-4 sm:p-5 text-center bg-[#FAF8F5]">
                  <span className="text-[9px] uppercase tracking-[0.22em] font-medium text-[#8A1F2D] block mb-1">
                    {previewItem.badge}
                  </span>
                  <h3 className="font-serif text-lg font-light text-[#181716] leading-tight mb-1.5">
                    {previewItem.title}
                  </h3>
                  <p className="text-stone-600 text-xs leading-relaxed mb-4 font-light line-clamp-3">
                    {previewItem.description}
                  </p>

                  <div className="flex flex-col gap-2">
                    <span className="btn-resort-primary text-center text-xs py-2 px-3">
                      {previewItem.cta_text}
                    </span>
                    <span className="text-[11px] text-stone-500 uppercase tracking-wider font-medium">
                      Dismiss
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-12 text-stone-400 text-xs">
                No active preview content available.
              </div>
            )}

            <div className="mt-4 pt-3 border-t border-white/10 text-stone-400 text-[11px] leading-relaxed flex items-start gap-2">
              <span className="text-amber-400 shrink-0">ℹ</span>
              <span>
                Modal opens automatically 1.8 seconds after page load. Once closed or clicked by a visitor, it is stored in <code className="text-amber-300">sessionStorage</code> so they are not disturbed again during their visit.
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Create / Edit Pop-up Modal Dialog ───────────────────────────────── */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setModalOpen(false)}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-stone-200 z-10 overflow-hidden my-8 max-h-[90vh] flex flex-col"
            >
              {/* Header */}
              <div className="px-6 py-4 border-b border-stone-100 flex items-center justify-between bg-stone-50/50">
                <div>
                  <h3 className="font-serif text-lg text-stone-900">
                    {editingAd ? 'Edit Pop-up Campaign' : 'New Website Pop-up Campaign'}
                  </h3>
                  <p className="text-xs text-stone-500">
                    Configure headline, creative banner, link and schedule.
                  </p>
                </div>
                <button
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-lg transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Form Body */}
              <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider mb-1">
                      Campaign Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Nepal Spring Music & Food Festival"
                      className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#8A1F2D]/20 focus:border-[#8A1F2D]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider mb-1">
                      Badge / Eyebrow Text
                    </label>
                    <input
                      type="text"
                      value={badgeLabel}
                      onChange={(e) => setBadgeLabel(e.target.value)}
                      placeholder="e.g. Featured Celebration, Mega Offer"
                      className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#8A1F2D]/20 focus:border-[#8A1F2D]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider mb-1">
                      Category / Subtitle Label
                    </label>
                    <input
                      type="text"
                      value={categoryLabel}
                      onChange={(e) => setCategoryLabel(e.target.value)}
                      placeholder="e.g. Nepal Mega Event, Grand Sponsor"
                      className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#8A1F2D]/20 focus:border-[#8A1F2D]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider mb-1">
                      Button (CTA) Text
                    </label>
                    <input
                      type="text"
                      value={ctaText}
                      onChange={(e) => setCtaText(e.target.value)}
                      placeholder="e.g. Explore Event Passes →"
                      className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#8A1F2D]/20 focus:border-[#8A1F2D]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider mb-1">
                    Target Link / Destination URL *
                  </label>
                  <input
                    type="text"
                    required
                    value={ctaLink}
                    onChange={(e) => setCtaLink(e.target.value)}
                    placeholder="e.g. /events/spring-fest or https://example.com"
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#8A1F2D]/20 focus:border-[#8A1F2D]"
                  />
                  <p className="text-[11px] text-stone-400 mt-1">
                    Internal paths (starting with /) stay in app; external links open in a new tab.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider mb-1">
                    Description
                  </label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Provide a compelling 2-3 sentence overview..."
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#8A1F2D]/20 focus:border-[#8A1F2D]"
                  />
                </div>

                {/* Image Banner + Upload */}
                <div>
                  <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider mb-1">
                    Banner Image URL *
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      required
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="https://..."
                      className="flex-1 px-3 py-2 border border-stone-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#8A1F2D]/20 focus:border-[#8A1F2D]"
                    />
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl text-xs font-medium transition-colors shrink-0">
                      <UploadCloud size={14} />
                      {uploadingImage ? 'Uploading...' : 'Upload Image'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleImageUpload}
                        disabled={uploadingImage}
                      />
                    </label>
                  </div>
                  {imageUrl && (
                    <div className="mt-2 h-24 w-48 rounded-lg overflow-hidden bg-stone-100 border border-stone-200">
                      <img src={imageUrl} alt="Preview" className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>

                {/* Scheduling & Priority */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-stone-100">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider mb-1">
                      Start Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider mb-1">
                      End Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 uppercase tracking-wider mb-1">
                      Priority (Weight)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={priority}
                      onChange={(e) => setPriority(Number(e.target.value))}
                      className="w-full px-3 py-2 border border-stone-300 rounded-xl text-sm"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="w-4 h-4 text-[#8A1F2D] rounded border-stone-300 focus:ring-[#8A1F2D]"
                    />
                    <span className="text-sm text-stone-800 font-medium">
                      Enable & Activate Campaign
                    </span>
                  </label>
                </div>

                <div className="pt-4 border-t border-stone-100 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 border border-stone-300 text-stone-700 rounded-xl text-sm font-medium hover:bg-stone-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 bg-[#8A1F2D] hover:bg-[#721925] text-white rounded-xl text-sm font-medium transition-colors shadow-sm disabled:opacity-50"
                  >
                    {saving ? 'Saving...' : editingAd ? 'Update Pop-up' : 'Create Pop-up'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Interactive Test Overlay (Simulates Exact Website Pop-up) ───────── */}
      <AnimatePresence>
        {interactiveTestOpen && previewItem && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setInteractiveTestOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            />

            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.35 }}
              className="relative w-full max-w-[480px] my-auto bg-[#FAF8F5] border border-[#E6E1D8] shadow-2xl z-10 overflow-hidden rounded-2xl max-h-[92vh] flex flex-col"
            >
              <button
                onClick={() => setInteractiveTestOpen(false)}
                aria-label="Close"
                className="absolute top-3 right-3 z-20 w-8 h-8 flex items-center justify-center bg-black/50 hover:bg-black/80 text-white text-sm rounded-full"
              >
                ✕
              </button>

              <div className="relative w-full bg-stone-950 overflow-hidden flex items-center justify-center shrink-0">
                <img
                  src={previewItem.image_url}
                  alt={previewItem.title}
                  className="w-full max-h-[56vh] sm:max-h-[64vh] object-contain mx-auto block"
                />
              </div>

              <div className="p-5 sm:p-8 text-center bg-[#FAF8F5] overflow-y-auto">
                <span className="text-[10px] uppercase tracking-[0.22em] font-medium text-[#8A1F2D] block mb-1.5 sm:mb-2">
                  {previewItem.badge}
                </span>
                <h3 className="font-serif text-xl sm:text-3xl font-light text-[#181716] leading-tight mb-2 sm:mb-3">
                  {previewItem.title}
                </h3>
                <p className="text-stone-600 text-xs sm:text-sm leading-relaxed mb-6 font-light max-w-sm mx-auto line-clamp-3">
                  {previewItem.description}
                </p>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                  <a
                    href={previewItem.cta_link}
                    onClick={() => {
                      toast.success(`CTA clicked! Navigates to ${previewItem.cta_link}`);
                      setInteractiveTestOpen(false);
                    }}
                    className="w-full sm:w-auto btn-resort-primary text-center"
                  >
                    {previewItem.cta_text}
                  </a>
                  <button
                    onClick={() => setInteractiveTestOpen(false)}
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

      {/* ── Confirm Delete Dialog ───────────────────────────────────────────── */}
      <ConfirmDialog
        isOpen={!!deletingId}
        title="Delete Pop-up Campaign?"
        message="Are you sure you want to delete this pop-up campaign? This cannot be undone."
        confirmText="Delete Campaign"
        isDestructive
        onConfirm={handleDelete}
        onClose={() => setDeletingId(null)}
      />
    </div>
  );
}
