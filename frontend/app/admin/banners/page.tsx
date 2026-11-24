'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { bannersApi, adminApi, eventsApi } from '@/lib/api';
import type { HeroBanner, Event } from '@/types';
import EventBannerCountdown from '@/components/events/EventBannerCountdown';
import {
  Sparkles,
  Plus,
  Eye,
  CheckCircle2,
  XCircle,
  Edit2,
  Trash2,
  ExternalLink,
  UploadCloud,
  X,
  ArrowRight,
  Save,
  Settings,
} from '@/lib/icons';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import EmptyState from '@/components/shared/EmptyState';
import UrgentAlertEditor from '@/components/admin/UrgentAlertEditor';

export default function AdminBannersPage() {
  const [banners, setBanners] = useState<HeroBanner[]>([]);
  const [availableEvents, setAvailableEvents] = useState<Event[]>([]);
  const [intervalSec, setIntervalSec] = useState<number>(5);
  const [intervalInput, setIntervalInput] = useState<number>(5);
  const [savingInterval, setSavingInterval] = useState(false);
  const [loading, setLoading] = useState(true);

  // Form / Dialog state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState<HeroBanner | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form Fields
  const [title, setTitle] = useState('');
  const [eyebrow, setEyebrow] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [mobileImageUrl, setMobileImageUrl] = useState('');
  const [ctaText, setCtaText] = useState('');
  const [ctaLink, setCtaLink] = useState('');
  const [priority, setPriority] = useState(1);
  const [isActive, setIsActive] = useState(true);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [eventId, setEventId] = useState<string | null>(null);
  const [eventDate, setEventDate] = useState<string | null>(null);

  // Deletion Dialog
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Live Carousel Preview state in Admin
  const [previewIndex, setPreviewIndex] = useState(0);
  const [isPreviewPaused, setIsPreviewPaused] = useState(false);

  // Fetch banners and interval
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [res, eventsRes] = await Promise.all([
        bannersApi.adminList(),
        eventsApi.list({ limit: 50 }).catch(() => ({ data: { data: [] } })),
      ]);
      const list: HeroBanner[] = res.data?.banners || [];
      const intervalVal: number = res.data?.interval || 5;
      setBanners(list);
      setAvailableEvents(eventsRes.data?.data || []);
      setIntervalSec(intervalVal);
      setIntervalInput(intervalVal);
    } catch (err: any) {
      console.error(err);
      toast.error('Failed to load hero banners.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Preview cycle timer
  const activeBanners = banners.filter((b) => b.is_active);
  useEffect(() => {
    if (isPreviewPaused || activeBanners.length <= 1) return;
    const timer = setInterval(() => {
      setPreviewIndex((prev) => (prev + 1) % activeBanners.length);
    }, Math.max(2, intervalSec) * 1000);
    return () => clearInterval(timer);
  }, [isPreviewPaused, activeBanners.length, intervalSec]);

  // Handle slide interval save
  const handleSaveInterval = async () => {
    if (intervalInput < 2 || intervalInput > 30) {
      toast.error('Rotation interval must be between 2 and 30 seconds.');
      return;
    }
    setSavingInterval(true);
    try {
      await bannersApi.updateInterval(intervalInput);
      setIntervalSec(intervalInput);
      toast.success(`Banner rotation interval saved (${intervalInput} seconds)!`);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to update rotation interval.');
    } finally {
      setSavingInterval(false);
    }
  };

  const openCreateModal = () => {
    setEditingBanner(null);
    setTitle('');
    setEyebrow('');
    setSubtitle('');
    setImageUrl('');
    setMobileImageUrl('');
    setCtaText('');
    setCtaLink('');
    setPriority(banners.length + 1);
    setIsActive(true);
    setSelectedEventId('');
    setEventId(null);
    setEventDate(null);
    setModalOpen(true);
  };

  const openEditModal = (b: HeroBanner) => {
    setEditingBanner(b);
    setTitle(b.title || '');
    setEyebrow(b.eyebrow || '');
    setSubtitle(b.subtitle || '');
    setImageUrl(b.image_url || '');
    setMobileImageUrl(b.mobile_image_url || '');
    setCtaText(b.cta_text || '');
    setCtaLink(b.cta_link || '');
    setPriority(b.priority ?? 1);
    setIsActive(b.is_active ?? true);
    setSelectedEventId(b.event_id || '');
    setEventId(b.event_id || null);
    setEventDate(b.event_date || null);
    setModalOpen(true);
  };

  const handleEventSelect = (selectedId: string) => {
    setSelectedEventId(selectedId);
    if (!selectedId) {
      setEventId(null);
      setEventDate(null);
      return;
    }
    const ev = availableEvents.find((e) => (e.id || (e as any)._id) === selectedId);
    if (ev) {
      setTitle(ev.title);
      setEyebrow(`Upcoming Event • ${ev.category || 'Celebration'}`);
      setSubtitle(ev.description || '');
      if (ev.cover_image || (ev.images && ev.images[0])) {
        setImageUrl(ev.cover_image || ev.images[0]);
      }
      setCtaText('Book Tickets Now');
      setCtaLink(`/events/${ev.slug || ev.id}`);
      setEventId(ev.id || (ev as any)._id);
      setEventDate(ev.start_datetime);
      toast.success(`Banner auto-filled from: "${ev.title}"`);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const res = await adminApi.uploadImage(file, 'banner');
      if (res.data?.url) {
        setImageUrl(res.data.url);
        toast.success('Banner image uploaded successfully!');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to upload banner image.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageUrl.trim()) {
      return toast.error('Please upload or provide an Image URL for the banner.');
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim() || null,
        eyebrow: eyebrow.trim() || null,
        subtitle: subtitle.trim() || null,
        image_url: imageUrl.trim(),
        mobile_image_url: mobileImageUrl.trim() || null,
        cta_text: ctaText.trim() || null,
        cta_link: ctaLink.trim() || null,
        priority: Number(priority) || 1,
        is_active: isActive,
        event_id: eventId || null,
        event_date: eventDate || null,
      };

      if (editingBanner) {
        const id = editingBanner.id || editingBanner._id;
        if (!id) throw new Error('Banner ID missing');
        await bannersApi.update(id, payload);
        toast.success('Hero banner updated successfully!');
      } else {
        await bannersApi.create(payload);
        toast.success('Hero banner created successfully!');
      }

      setModalOpen(false);
      fetchData();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to save hero banner.');
    } finally {
      setSaving(false);
    }
  };

  const toggleBannerStatus = async (banner: HeroBanner) => {
    const id = banner.id || banner._id;
    if (!id) return;
    const nextState = !banner.is_active;
    try {
      await bannersApi.update(id, { is_active: nextState });
      setBanners((prev) =>
        prev.map((item) => ((item.id || item._id) === id ? { ...item, is_active: nextState } : item))
      );
      toast.success(`Banner ${nextState ? 'activated' : 'paused'}.`);
    } catch (err: any) {
      toast.error('Failed to change status.');
    }
  };

  const handleDelete = async () => {
    if (!deletingId) return;
    try {
      await bannersApi.delete(deletingId);
      toast.success('Banner deleted successfully.');
      setDeletingId(null);
      fetchData();
    } catch (err: any) {
      toast.error('Failed to delete banner.');
    }
  };

  const currentPreviewBanner = activeBanners[previewIndex % (activeBanners.length || 1)];

  return (
    <div className="p-6 sm:p-10 max-w-7xl mx-auto space-y-8">
      {/* ── Top Header ──────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[#E6E1D8]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs uppercase tracking-widest text-[#A07840] font-medium">
              Hero Section Customization
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#A07840]" />
            <span className="text-xs text-stone-600">Homepage Backdrop</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-light text-[#181716] tracking-tight">
            Homepage Hero Banners
          </h1>
          <p className="text-stone-600 text-xs sm:text-sm font-light mt-1 max-w-2xl">
            Manage sliding background images that rotate smoothly behind the homepage hero section.
            Control display order, rotation interval, and optional customized headlines.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={openCreateModal}
            className="flex items-center gap-2 px-5 py-2.5 bg-[#C5A059] text-white text-xs sm:text-sm font-medium tracking-wide uppercase rounded-[2px] shadow-sm hover:bg-[#A07840] transition-colors"
          >
            <Plus size={16} />
            <span>Add Banner</span>
          </button>
        </div>
      </div>

      {/* ── Top Urgent Alert Bar Configuration ─────────────────────── */}
      <UrgentAlertEditor />

      {/* ── Interval & Quick Settings Card ─────────────────────────── */}
      <div className="bg-[#FAF8F5] border border-[#E6E1D8] rounded-[2px] p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-[2px] bg-white border border-[#E6E1D8] flex items-center justify-center text-[#C5A059] shrink-0 mt-0.5">
            <Settings size={20} />
          </div>
          <div>
            <h3 className="font-serif text-lg font-medium text-[#181716]">
              Slide Rotation Interval
            </h3>
            <p className="text-xs text-stone-600 font-light mt-0.5 max-w-lg">
              Controls how many seconds each banner stays visible before smoothly sliding or crossfading to the next one on the homepage.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center border border-[#E6E1D8] bg-white rounded-[2px] px-3 py-1.5 shadow-xs">
            <input
              type="number"
              min={2}
              max={30}
              value={intervalInput}
              onChange={(e) => setIntervalInput(Number(e.target.value))}
              className="w-16 text-center text-sm font-mono font-medium text-[#181716] focus:outline-none"
            />
            <span className="text-xs text-stone-600 font-mono pl-1">seconds</span>
          </div>

          <button
            onClick={handleSaveInterval}
            disabled={savingInterval || intervalInput === intervalSec}
            className="flex items-center gap-2 px-4 py-2 bg-[#181716] text-white text-xs font-medium uppercase tracking-wider rounded-[2px] hover:bg-stone-800 disabled:opacity-50 transition-colors"
          >
            <Save size={14} />
            <span>{savingInterval ? 'Saving...' : 'Save Interval'}</span>
          </button>
        </div>
      </div>

      {/* ── Live Hero Banner Simulator / Preview ────────────────────── */}
      <div className="border border-[#E6E1D8] bg-[#0E0F12] text-white rounded-[2px] overflow-hidden shadow-md">
        <div className="p-4 bg-black/60 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs font-mono uppercase tracking-wider text-white/80">
              Live Homepage Hero Simulator ({intervalSec}s Auto-Slide)
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            {activeBanners.length > 0 && (
              <span className="text-white/60 font-mono">
                Slide {((previewIndex % activeBanners.length) + 1)} of {activeBanners.length}
              </span>
            )}
            <button
              onClick={() => setIsPreviewPaused(!isPreviewPaused)}
              className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white/90 text-xs font-mono uppercase transition-colors"
            >
              {isPreviewPaused ? '▶ Resume' : '⏸ Pause'}
            </button>
          </div>
        </div>

        {/* Hero Preview Box */}
        <div className="relative min-h-[320px] sm:min-h-[380px] flex flex-col justify-center items-center text-center p-8 overflow-hidden">
          {/* Animated Background */}
          {activeBanners.length > 0 ? (
            <AnimatePresence mode="wait">
              <motion.div
                key={currentPreviewBanner?._id || currentPreviewBanner?.id || previewIndex}
                initial={{ opacity: 0, scale: 1.05 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.9, ease: 'easeInOut' }}
                className="absolute inset-0 z-0"
              >
                <img
                  src={currentPreviewBanner?.image_url}
                  alt={currentPreviewBanner?.title || 'Hero Banner'}
                  className="w-full h-full object-cover opacity-45"
                />
              </motion.div>
            </AnimatePresence>
          ) : (
            <div className="absolute inset-0 z-0">
              <img
                src="https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=2400&q=80"
                alt="Default Backdrop"
                className="w-full h-full object-cover opacity-35 scale-105"
              />
            </div>
          )}

          {/* Dark Overlay for readability */}
          <div className="absolute inset-0 z-1 bg-gradient-to-b from-[#0E0F12]/80 via-[#0E0F12]/50 to-[#0E0F12]" />

          {/* Foreground Hero Content Mockup */}
          <div className="relative z-10 max-w-2xl mx-auto space-y-4">
            <span className="text-[10px] sm:text-xs font-semibold tracking-[0.28em] uppercase text-[#DFBF7A] inline-block">
              {currentPreviewBanner?.eyebrow || "Nepal's Digital Marketplace & Experience Hub"}
            </span>

            <h2 className="font-serif text-3xl sm:text-5xl font-light text-white tracking-tight leading-tight">
              {currentPreviewBanner?.title || "Discover. Shop. Celebrate."}
            </h2>

            <p className="text-white/75 text-xs sm:text-sm font-light leading-relaxed max-w-lg mx-auto">
              {currentPreviewBanner?.subtitle ||
                'Everything happening across Nepal — from events and party palaces to local products and community voting.'}
            </p>

            {currentPreviewBanner?.event_date && (
              <div className="py-1 flex justify-center">
                <EventBannerCountdown
                  targetDate={currentPreviewBanner.event_date}
                  variant="compact"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <span className="px-4 py-2 bg-[#C5A059] text-white text-xs font-medium tracking-wide uppercase rounded-[2px]">
                {currentPreviewBanner?.cta_text || 'Explore Events →'}
              </span>
              <span className="px-4 py-2 border border-white/30 text-white text-xs font-medium uppercase rounded-[2px]">
                Find a Party Palace
              </span>
            </div>
          </div>

          {/* Slide Indicator Dots */}
          {activeBanners.length > 1 && (
            <div className="absolute bottom-4 z-20 flex items-center gap-2">
              {activeBanners.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setPreviewIndex(i)}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    i === (previewIndex % activeBanners.length)
                      ? 'w-7 bg-[#DFBF7A]'
                      : 'w-2 bg-white/40 hover:bg-white/70'
                  }`}
                  aria-label={`Go to slide ${i + 1}`}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Banners List Section ────────────────────────────────────── */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-light text-[#181716]">
            Configured Banners ({banners.length})
          </h2>
          <span className="text-xs text-stone-600 font-mono">
            {activeBanners.length} active • {banners.length - activeBanners.length} paused
          </span>
        </div>

        {loading ? (
          <div className="py-20 text-center text-stone-600 font-mono text-xs">
            Loading hero banners...
          </div>
        ) : banners.length === 0 ? (
          <EmptyState
            icon="🖼️"
            title="No Hero Banners Added"
            description="The homepage is currently displaying the fallback event backdrop. Click 'Add Banner' to upload high-resolution images that automatically rotate."
            actionLabel="Add Your First Banner"
            onAction={openCreateModal}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {banners.map((banner) => {
              const bId = banner.id || banner._id || '';
              return (
                <div
                  key={bId}
                  className="bg-white border border-[#E6E1D8] rounded-[2px] overflow-hidden shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
                >
                  {/* Banner Image Preview */}
                  <div className="relative aspect-video w-full bg-stone-900 overflow-hidden group">
                    <img
                      src={banner.image_url}
                      alt={banner.title || 'Hero Banner'}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />

                    {/* Gradient overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

                    {/* Priority & Status Badges */}
                    <div className="absolute top-3 left-3 flex items-center gap-2">
                      <span className="px-2 py-0.5 bg-black/60 backdrop-blur-sm text-white font-mono text-[10px] rounded-[2px] border border-white/10">
                        Priority: {banner.priority}
                      </span>
                      <button
                        onClick={() => toggleBannerStatus(banner)}
                        className={`px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded-[2px] border flex items-center gap-1 transition-colors ${
                          banner.is_active
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/30'
                            : 'bg-stone-500/30 text-stone-300 border-stone-400/30 hover:bg-stone-500/50'
                        }`}
                      >
                        {banner.is_active ? (
                          <>
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            Active
                          </>
                        ) : (
                          <>
                            <span className="w-1.5 h-1.5 rounded-full bg-stone-400" />
                            Paused
                          </>
                        )}
                      </button>
                    </div>

                    {/* Banner Headline Preview on Card */}
                    <div className="absolute bottom-3 left-3 right-3">
                      {banner.eyebrow && (
                        <p className="text-[10px] font-medium uppercase tracking-widest text-[#DFBF7A] truncate">
                          {banner.eyebrow}
                        </p>
                      )}
                      <h4 className="font-serif text-base text-white font-medium truncate">
                        {banner.title || '(Uses default headline)'}
                      </h4>
                    </div>
                  </div>

                  {/* Card Content & Details */}
                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      {banner.subtitle && (
                        <p className="text-xs text-stone-600 font-light line-clamp-2">
                          {banner.subtitle}
                        </p>
                      )}

                      {banner.cta_link && (
                        <div className="flex items-center gap-1.5 text-xs text-[#A07840] font-mono pt-1">
                          <ExternalLink size={12} />
                          <span className="truncate">{banner.cta_text || 'Link'}: {banner.cta_link}</span>
                        </div>
                      )}
                    </div>

                    {/* Actions Toolbar */}
                    <div className="pt-3 border-t border-[#E6E1D8] flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openEditModal(banner)}
                          className="flex items-center gap-1 text-xs text-stone-700 hover:text-[#181716] font-medium px-2.5 py-1 rounded-[2px] border border-[#E6E1D8] hover:bg-[#FAF8F5] transition-colors"
                        >
                          <Edit2 size={13} />
                          <span>Edit</span>
                        </button>
                        <button
                          onClick={() => setDeletingId(bId)}
                          className="flex items-center gap-1 text-xs text-rose-700 hover:text-rose-800 font-medium px-2.5 py-1 rounded-[2px] border border-rose-200 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 size={13} />
                          <span>Delete</span>
                        </button>
                      </div>

                      <a
                        href={banner.image_url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-stone-400 hover:text-stone-700 p-1"
                        title="Open image in new tab"
                      >
                        <Eye size={15} />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Create / Edit Banner Modal ──────────────────────────────── */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.98, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 10 }}
              className="bg-[#FAF8F5] border border-[#E6E1D8] rounded-[2px] shadow-2xl p-6 sm:p-8 w-full max-w-2xl relative z-10 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between pb-4 border-b border-[#E6E1D8] mb-6">
                <div>
                  <h3 className="font-serif text-2xl font-light text-[#181716]">
                    {editingBanner ? 'Edit Hero Banner' : 'Create New Hero Banner'}
                  </h3>
                  <p className="text-xs text-stone-600 font-light mt-0.5">
                    Configure the background image and optional typography overrides for the homepage carousel.
                  </p>
                </div>
                <button
                  onClick={() => setModalOpen(false)}
                  className="text-stone-400 hover:text-stone-700 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                {/* Optional Auto-fill from Listed Event */}
                {availableEvents.length > 0 && (
                  <div className="bg-[#FAF8F5] border border-[#E6E1D8] p-3.5 rounded-[2px]">
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#A07840]">
                        Link to Listed Event (Optional)
                      </label>
                      {selectedEventId && (
                        <button
                          type="button"
                          onClick={() => handleEventSelect('')}
                          className="text-[10px] text-stone-500 hover:text-rose-600 underline"
                        >
                          Clear Selection
                        </button>
                      )}
                    </div>
                    <select
                      value={selectedEventId}
                      onChange={(e) => handleEventSelect(e.target.value)}
                      className="w-full px-3 py-2 border border-[#E6E1D8] bg-white rounded-[2px] text-xs text-[#181716] focus:outline-none focus:border-[#C5A059]"
                    >
                      <option value="">-- Custom Banner (No Event Linked) --</option>
                      {availableEvents.map((ev) => (
                        <option key={ev.id || (ev as any)._id} value={ev.id || (ev as any)._id}>
                          {ev.title} ({ev.category}) - {new Date(ev.start_datetime).toLocaleDateString()}
                        </option>
                      ))}
                    </select>
                    <p className="text-[10px] text-stone-500 mt-1">
                      Selecting an event auto-fills the poster image, title, category, ticket booking link, and adds a live countdown timer.
                    </p>
                  </div>
                )}

                {/* Image Upload / URL Field */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-stone-700">
                    Banner Background Image <span className="text-rose-500">*</span>
                  </label>
                  
                  {/* Cloudinary / Storage Upload */}
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 px-4 py-2 border border-dashed border-[#C5A059] bg-white hover:bg-amber-50/50 rounded-[2px] cursor-pointer text-xs font-medium text-[#A07840] transition-colors">
                      <UploadCloud size={16} />
                      <span>{uploadingImage ? 'Uploading...' : 'Upload Image File'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        disabled={uploadingImage}
                        className="hidden"
                      />
                    </label>
                    <span className="text-xs text-stone-600">or paste direct image URL below</span>
                  </div>

                  <input
                    type="url"
                    placeholder="https://images.unsplash.com/... or uploaded URL"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    required
                    className="w-full px-3.5 py-2 border border-[#E6E1D8] bg-white rounded-[2px] text-xs font-mono text-[#181716] focus:outline-none focus:border-[#C5A059]"
                  />

                  {/* Optional Mobile-Specific Banner Image */}
                  <div className="pt-2">
                    <label className="block text-[11px] font-medium text-stone-600 mb-1">
                      Mobile Optimized Creative (Optional)
                    </label>
                    <input
                      type="url"
                      placeholder="Optional 4:5 or 9:16 mobile poster URL"
                      value={mobileImageUrl}
                      onChange={(e) => setMobileImageUrl(e.target.value)}
                      className="w-full px-3.5 py-1.5 border border-[#E6E1D8] bg-white rounded-[2px] text-xs font-mono text-[#181716] focus:outline-none focus:border-[#C5A059]"
                    />
                    <p className="text-[10px] text-stone-500 mt-0.5">
                      If omitted, the main banner is cleanly framed in an uncropped responsive card on mobile with zero edge clipping.
                    </p>
                  </div>

                  {imageUrl && (
                    <div className="relative aspect-video w-full rounded-[2px] overflow-hidden border border-[#E6E1D8] mt-2 bg-stone-900">
                      <img
                        src={imageUrl}
                        alt="Preview"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-b from-[#0E0F12]/80 via-[#0E0F12]/50 to-[#0E0F12]" />
                      <div className="absolute inset-0 flex items-center justify-center p-4 text-center">
                        <span className="text-xs text-white/90 font-serif">
                          Hero Overlay Simulation Preview
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Eyebrow & Title */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-stone-700 mb-1">
                      Eyebrow Tag (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Grand Celebration 2026"
                      value={eyebrow}
                      onChange={(e) => setEyebrow(e.target.value)}
                      className="w-full px-3.5 py-2 border border-[#E6E1D8] bg-white rounded-[2px] text-xs text-[#181716] focus:outline-none focus:border-[#C5A059]"
                    />
                    <p className="text-[10px] text-stone-600 mt-1">
                      Default: Nepal's Digital Marketplace & Experience Hub
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-stone-700 mb-1">
                      Headline Title (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Discover. Shop. Celebrate."
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full px-3.5 py-2 border border-[#E6E1D8] bg-white rounded-[2px] text-xs text-[#181716] focus:outline-none focus:border-[#C5A059]"
                    />
                    <p className="text-[10px] text-stone-600 mt-1">
                      Default: Discover. Shop. Celebrate.
                    </p>
                  </div>
                </div>

                {/* Subtitle / Description */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-stone-700 mb-1">
                    Subtitle Description (Optional)
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Short description displayed below the headline..."
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    className="w-full px-3.5 py-2 border border-[#E6E1D8] bg-white rounded-[2px] text-xs text-[#181716] focus:outline-none focus:border-[#C5A059]"
                  />
                </div>

                {/* CTA text & CTA link */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-stone-700 mb-1">
                      Button Text (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Explore Events →"
                      value={ctaText}
                      onChange={(e) => setCtaText(e.target.value)}
                      className="w-full px-3.5 py-2 border border-[#E6E1D8] bg-white rounded-[2px] text-xs text-[#181716] focus:outline-none focus:border-[#C5A059]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-stone-700 mb-1">
                      Button Link (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. /events or https://..."
                      value={ctaLink}
                      onChange={(e) => setCtaLink(e.target.value)}
                      className="w-full px-3.5 py-2 border border-[#E6E1D8] bg-white rounded-[2px] text-xs font-mono text-[#181716] focus:outline-none focus:border-[#C5A059]"
                    />
                  </div>
                </div>

                {/* Priority & Active Status */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-stone-700 mb-1">
                      Display Priority (Ordering)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={priority}
                      onChange={(e) => setPriority(Number(e.target.value))}
                      className="w-full px-3.5 py-2 border border-[#E6E1D8] bg-white rounded-[2px] text-xs font-mono text-[#181716] focus:outline-none focus:border-[#C5A059]"
                    />
                    <p className="text-[10px] text-stone-600 mt-1">
                      Higher numbers appear earlier in the slide rotation.
                    </p>
                  </div>

                  <div className="flex items-center gap-3 pt-6">
                    <input
                      type="checkbox"
                      id="bannerIsActive"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="w-4 h-4 text-[#C5A059] border-[#E6E1D8] rounded-[2px] focus:ring-[#C5A059]"
                    />
                    <label htmlFor="bannerIsActive" className="text-xs font-medium text-stone-800 cursor-pointer">
                      Active (Display in homepage carousel)
                    </label>
                  </div>
                </div>

                {/* Form Buttons */}
                <div className="pt-6 border-t border-[#E6E1D8] flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 border border-[#E6E1D8] bg-white text-xs font-medium text-stone-700 rounded-[2px] hover:bg-stone-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-2 bg-[#C5A059] text-white text-xs font-medium uppercase tracking-wider rounded-[2px] hover:bg-[#A07840] disabled:opacity-50 transition-colors"
                  >
                    {saving ? 'Saving...' : editingBanner ? 'Save Changes' : 'Create Banner'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Delete Confirmation Dialog ─────────────────────────────── */}
      <ConfirmDialog
        isOpen={!!deletingId}
        onClose={() => setDeletingId(null)}
        onConfirm={handleDelete}
        title="Delete Hero Banner"
        message="Are you sure you want to permanently delete this hero banner? It will immediately stop rotating on the homepage."
        confirmText="Delete Banner"
        isDestructive={true}
      />
    </div>
  );
}
