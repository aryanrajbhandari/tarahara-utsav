'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { adminApi, banquetHallsApi } from '@/lib/api';
import EmptyState from '@/components/shared/EmptyState';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import type { BanquetHall, PartyPalace } from '@/types';

const HALL_TYPES = [
  'Grand Banquet Hall',
  'AC Dining Hall',
  'Open Lawn & Mandap Ground',
  'Rooftop Celebration Lounge',
  'Mini Ceremony Hall',
  'VIP Reception Ballroom',
  'Cultural & Puja Courtyard',
];

const SHIFT_TYPES = [
  'Full Day (08:00 AM – 11:00 PM)',
  'Day Shift (08:00 AM – 04:00 PM)',
  'Night Shift (05:00 PM – 11:30 PM)',
  'Custom Shift',
];

const HALL_AMENITIES = [
  'Central Air Conditioning',
  'Elevated Stage & Mandap Setup',
  'Crystal Chandeliers & Ambient Lights',
  'Sound System & Cordless Mics',
  'Bridal Dressing / Green Room',
  'Direct Kitchen & Buffet Access',
  'Banquet Chairs & Round Tables',
  'LED Backdrop & Projector Screen',
  'Carpeted & Polished Flooring',
  'Dedicated Bar & Beverage Counter',
  'Power Backup & Inverter',
];

function AdminBanquetHallsContent() {
  const searchParams = useSearchParams();
  const queryPalaceId = searchParams.get('palaceId');

  const [palaces, setPalaces] = useState<PartyPalace[]>([]);
  const [selectedPalaceId, setSelectedPalaceId] = useState<string>(queryPalaceId || '');
  const [halls, setHalls] = useState<BanquetHall[]>([]);
  const [loadingPalaces, setLoadingPalaces] = useState(true);
  const [loadingHalls, setLoadingHalls] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingHall, setEditingHall] = useState<BanquetHall | null>(null);

  // Form Fields
  const [name, setName] = useState('');
  const [hallNumber, setHallNumber] = useState('');
  const [type, setType] = useState('Grand Banquet Hall');
  const [shiftType, setShiftType] = useState('Full Day (08:00 AM – 11:00 PM)');
  const [description, setDescription] = useState('');
  const [maxGuests, setMaxGuests] = useState<number>(300);
  const [basePrice, setBasePrice] = useState<number>(50000);
  const [weekendPrice, setWeekendPrice] = useState<number | ''>('');
  const [sizeSqm, setSizeSqm] = useState<number | ''>('');
  const [amenities, setAmenities] = useState<string[]>([]);
  const [isAvailable, setIsAvailable] = useState(true);

  // Images
  const [images, setImages] = useState<string[]>([]);
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Confirm delete
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [hallToDeactivate, setHallToDeactivate] = useState<BanquetHall | null>(null);

  // Load palaces
  useEffect(() => {
    adminApi.listPalaces({ limit: 100 })
      .then((res) => {
        const list = res.data.data ?? [];
        setPalaces(list);
        if (!selectedPalaceId && list.length > 0) {
          const firstId = list[0].id || list[0]._id || '';
          setSelectedPalaceId(firstId);
        }
      })
      .catch(() => toast.error('Failed to load party palaces'))
      .finally(() => setLoadingPalaces(false));
  }, []);

  // Update selected if query parameter changes
  useEffect(() => {
    if (queryPalaceId) {
      setSelectedPalaceId(queryPalaceId);
    }
  }, [queryPalaceId]);

  // Load halls whenever palace changes
  const loadHalls = (palaceId: string) => {
    if (!palaceId) return;
    setLoadingHalls(true);
    adminApi.listHallsForPalace(palaceId)
      .then((res) => setHalls(res.data.data ?? []))
      .catch(() => toast.error('Failed to load banquet halls for selected palace'))
      .finally(() => setLoadingHalls(false));
  };

  useEffect(() => {
    if (selectedPalaceId) {
      loadHalls(selectedPalaceId);
    }
  }, [selectedPalaceId]);

  const currentPalace = palaces.find((p) => (p.id || p._id) === selectedPalaceId);

  const openCreateModal = () => {
    setEditingHall(null);
    setName('');
    setHallNumber(`H-${halls.length + 1}`);
    setType('Grand Banquet Hall');
    setShiftType('Full Day (08:00 AM – 11:00 PM)');
    setDescription('');
    setMaxGuests(350);
    setBasePrice(60000);
    setWeekendPrice('');
    setSizeSqm('');
    setAmenities(['Central Air Conditioning', 'Elevated Stage & Mandap Setup', 'Sound System & Cordless Mics', 'Bridal Dressing / Green Room']);
    setIsAvailable(true);
    setImages([]);
    setImageUrl('');
    setModalOpen(true);
  };

  const openEditModal = (h: BanquetHall) => {
    setEditingHall(h);
    setName(h.name || '');
    setHallNumber(h.hall_number || h.room_number || '');
    setType(h.type || 'Grand Banquet Hall');
    setShiftType(h.shift_type || 'Full Day (08:00 AM – 11:00 PM)');
    setDescription(h.description || '');
    setMaxGuests(h.max_guests || 250);
    setBasePrice(h.base_price || 0);
    setWeekendPrice(h.weekend_price ?? '');
    setSizeSqm(h.size_sqm ?? '');
    setAmenities(h.amenities || []);
    setIsAvailable(h.is_available !== false);
    setImages(h.images || []);
    setImageUrl('');
    setModalOpen(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await adminApi.uploadImage(file, 'hall');
      const url = res.data.secure_url || res.data.url;
      if (url) {
        setImages((prev) => [...prev, url]);
        toast.success('Hall photo uploaded');
      }
    } catch {
      toast.error('Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const addImageUrl = () => {
    if (!imageUrl.trim()) return;
    setImages((prev) => [...prev, imageUrl.trim()]);
    setImageUrl('');
  };

  const removeImage = (index: number) => {
    setImages(images.filter((_, i) => i !== index));
  };

  const toggleAmenity = (item: string) => {
    if (amenities.includes(item)) {
      setAmenities(amenities.filter((a) => a !== item));
    } else {
      setAmenities([...amenities, item]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPalaceId) return toast.error('Please select a party palace first');
    if (!name.trim()) return toast.error('Hall name is required');
    if (basePrice <= 0) return toast.error('Base hire rate must be greater than 0');

    setSubmitting(true);
    const payload = {
      palace_id: selectedPalaceId,
      hotel_id: selectedPalaceId,
      name,
      hall_number: hallNumber,
      room_number: hallNumber,
      type,
      shift_type: shiftType,
      description,
      max_guests: maxGuests,
      base_price: Number(basePrice),
      weekend_price: weekendPrice ? Number(weekendPrice) : undefined,
      size_sqm: sizeSqm ? Number(sizeSqm) : undefined,
      amenities,
      is_available: isAvailable,
      images,
    };

    try {
      const hId = editingHall?.id || editingHall?._id;
      if (editingHall && hId) {
        await adminApi.updateHall(hId, payload);
        toast.success('Banquet hall updated');
      } else {
        await adminApi.createHall(payload);
        toast.success('Banquet hall created');
      }
      setModalOpen(false);
      loadHalls(selectedPalaceId);
    } catch (err: unknown) {
      const errorMsg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Operation failed';
      toast.error(errorMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeactivate = async () => {
    const hId = hallToDeactivate?.id || hallToDeactivate?._id;
    if (!hId) return;
    setActionLoading(hId);
    try {
      await adminApi.deleteHall(hId);
      toast.success('Banquet hall deactivated');
      setConfirmOpen(false);
      loadHalls(selectedPalaceId);
    } catch {
      toast.error('Failed to deactivate hall');
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-stone-200/80 shadow-sm">
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900 tracking-tight flex items-center gap-2">
            <span>🎪</span> Banquet Halls & Celebration Spaces
          </h1>
          <p className="text-stone-500 text-sm mt-1">
            Configure ballrooms, open lawn grounds, dining spaces, and ceremony halls for each party palace.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/admin/party-palaces"
            className="px-4 py-2 text-sm font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-xl transition-colors flex items-center gap-2"
          >
            <span>🏛️</span> Party Palaces
          </Link>
          <button
            onClick={openCreateModal}
            disabled={!selectedPalaceId}
            className="px-4 py-2 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-700 disabled:opacity-50 rounded-xl shadow-sm transition-colors flex items-center gap-2"
          >
            <span>+</span> Add Banquet Hall
          </button>
        </div>
      </div>

      {/* Palace Selector Banner */}
      <div className="bg-amber-50/60 border border-amber-200/80 rounded-2xl p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-2xl shrink-0">
            🏛️
          </div>
          <div>
            <label className="block text-xs font-semibold text-amber-900 uppercase tracking-wider mb-1">
              Selected Party Palace Property
            </label>
            {loadingPalaces ? (
              <div className="h-6 w-48 bg-amber-200/50 rounded animate-pulse" />
            ) : palaces.length === 0 ? (
              <p className="text-sm font-medium text-amber-800">
                No party palaces found. <Link href="/admin/party-palaces" className="underline font-bold">Create a palace first</Link>.
              </p>
            ) : (
              <select
                value={selectedPalaceId}
                onChange={(e) => setSelectedPalaceId(e.target.value)}
                className="font-serif font-bold text-stone-900 bg-white border border-amber-300 rounded-lg px-3 py-1.5 text-base focus:ring-2 focus:ring-amber-500"
              >
                {palaces.map((p) => {
                  const pId = p.id || p._id || '';
                  return (
                    <option key={pId} value={pId}>
                      {p.name} ({p.address?.city || 'Tarahara'}) — Cap: {p.capacity || 500}
                    </option>
                  );
                })}
              </select>
            )}
          </div>
        </div>

        {currentPalace && (
          <div className="flex items-center gap-4 text-xs text-amber-900/80 bg-white/70 px-4 py-2 rounded-xl border border-amber-200/50">
            <div>
              <span className="text-stone-400 block">Total Venue Capacity</span>
              <span className="font-semibold text-stone-900 text-sm">👥 {currentPalace.capacity} guests</span>
            </div>
            <div className="h-6 w-px bg-amber-200" />
            <div>
              <span className="text-stone-400 block">Operating Hours</span>
              <span className="font-semibold text-stone-900 text-sm">
                {currentPalace.event_start_time || '08:00 AM'} – {currentPalace.event_end_time || '11:00 PM'}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Halls Grid / Table */}
      {loadingHalls ? (
        <div className="bg-white p-12 rounded-2xl border border-stone-200 text-center">
          <div className="w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-stone-500 text-sm">Loading banquet halls...</p>
        </div>
      ) : halls.length === 0 ? (
        <EmptyState
          icon="🎪"
          title="No Banquet Halls Configured"
          description={`There are currently no celebration halls registered under ${currentPalace?.name || 'this party palace'}.`}
          action={
            <button
              onClick={openCreateModal}
              disabled={!selectedPalaceId}
              className="mt-4 px-4 py-2 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-xl transition"
            >
              Add First Hall
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {halls.map((h) => {
            const hId = h.id || h._id || '';
            const img = h.images?.[0] || 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=600&q=80';
            return (
              <div
                key={hId}
                className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow group"
              >
                <div>
                  {/* Photo thumbnail */}
                  <div className="relative aspect-video bg-stone-100 overflow-hidden">
                    <img
                      src={img}
                      alt={h.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                      <span className="px-2 py-0.5 text-[11px] font-semibold bg-stone-900/80 text-white rounded-md backdrop-blur-xs">
                        {h.type || 'Banquet Hall'}
                      </span>
                    </div>
                    <div className="absolute top-2.5 right-2.5">
                      <span
                        className={`px-2 py-0.5 text-[11px] font-semibold rounded-md backdrop-blur-xs ${
                          h.is_available
                            ? 'bg-emerald-600/90 text-white'
                            : 'bg-rose-600/90 text-white'
                        }`}
                      >
                        {h.is_available ? 'Available' : 'Unavailable'}
                      </span>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-serif font-bold text-stone-900 text-base">{h.name}</h3>
                        {(h.hall_number || h.room_number) && (
                          <span className="text-[11px] font-mono text-stone-400">
                            Code: {h.hall_number || h.room_number}
                          </span>
                        )}
                      </div>
                      <div className="text-right">
                        <span className="text-base font-bold text-amber-700">
                          Rs. {h.base_price?.toLocaleString()}
                        </span>
                        <span className="block text-[10px] text-stone-400 font-medium">per shift / day</span>
                      </div>
                    </div>

                    <p className="text-xs text-stone-500 line-clamp-2">
                      {h.description || 'Spacious celebration hall ideal for wedding receptions, banquets, and rituals.'}
                    </p>

                    {/* Quick Specs */}
                    <div className="grid grid-cols-2 gap-2 text-xs bg-stone-50 p-2.5 rounded-xl border border-stone-100 text-stone-600">
                      <div>
                        <span className="text-stone-400 block text-[10px] uppercase">Guest Capacity</span>
                        <span className="font-semibold text-stone-800">👥 {h.max_guests} guests</span>
                      </div>
                      <div>
                        <span className="text-stone-400 block text-[10px] uppercase">Shift Format</span>
                        <span className="font-semibold text-stone-800 truncate block">
                          {h.shift_type || 'Full Day'}
                        </span>
                      </div>
                    </div>

                    {/* Amenities Badges */}
                    {h.amenities && h.amenities.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {h.amenities.slice(0, 3).map((a) => (
                          <span
                            key={a}
                            className="px-2 py-0.5 text-[10px] bg-stone-100 text-stone-600 rounded-md"
                          >
                            ✓ {a}
                          </span>
                        ))}
                        {h.amenities.length > 3 && (
                          <span className="px-1.5 py-0.5 text-[10px] bg-stone-100 text-stone-400 rounded-md">
                            +{h.amenities.length - 3} more
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="p-4 pt-0 border-t border-stone-100 mt-2 flex items-center justify-end gap-2">
                  <button
                    onClick={() => openEditModal(h)}
                    className="px-3 py-1.5 text-xs font-semibold text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg transition"
                  >
                    Edit Hall
                  </button>
                  {h.is_available && (
                    <button
                      onClick={() => {
                        setHallToDeactivate(h);
                        setConfirmOpen(true);
                      }}
                      disabled={actionLoading === hId}
                      className="px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg transition"
                    >
                      Deactivate
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE / EDIT MODAL */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden my-8"
            >
              <div className="px-6 py-4 border-b border-stone-200 flex justify-between items-center bg-stone-50">
                <div>
                  <h2 className="text-lg font-serif font-bold text-stone-900">
                    {editingHall ? 'Edit Banquet Hall' : 'Add New Banquet Hall / Space'}
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    For: <span className="font-semibold text-amber-800">{currentPalace?.name}</span>
                  </p>
                </div>
                <button
                  onClick={() => setModalOpen(false)}
                  className="text-stone-400 hover:text-stone-700 text-xl font-bold"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Hall Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Sagarmatha Grand Ballroom"
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Hall Number / Space Code
                    </label>
                    <input
                      type="text"
                      value={hallNumber}
                      onChange={(e) => setHallNumber(e.target.value)}
                      placeholder="e.g. H-01 or LAWN-A"
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Hall / Space Type
                    </label>
                    <select
                      value={type}
                      onChange={(e) => setType(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                    >
                      {HALL_TYPES.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Booking Shift Type
                    </label>
                    <select
                      value={shiftType}
                      onChange={(e) => setShiftType(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                    >
                      {SHIFT_TYPES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Max Guests Capacity *
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      value={maxGuests}
                      onChange={(e) => setMaxGuests(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Base Hire Rate (NPR) *
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={basePrice}
                      onChange={(e) => setBasePrice(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Weekend / Peak Rate (NPR)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={weekendPrice}
                      onChange={(e) => setWeekendPrice(e.target.value ? Number(e.target.value) : '')}
                      placeholder="Optional"
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Floor Area (Sq. Meters or Sq. Feet)
                  </label>
                  <input
                    type="number"
                    value={sizeSqm}
                    onChange={(e) => setSizeSqm(e.target.value ? Number(e.target.value) : '')}
                    placeholder="e.g. 450"
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Hall Description
                  </label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Grand, pillarless air-conditioned celebration hall with crystal chandeliers and stage..."
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  />
                </div>

                {/* Amenities */}
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                    Hall Amenities & Features
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {HALL_AMENITIES.map((item) => (
                      <label
                        key={item}
                        className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer select-none transition ${
                          amenities.includes(item)
                            ? 'bg-amber-50 border-amber-300 text-amber-900 font-medium'
                            : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={amenities.includes(item)}
                          onChange={() => toggleAmenity(item)}
                          className="rounded text-amber-600 focus:ring-amber-500"
                        />
                        <span>{item}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Photos */}
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                    Hall Photos
                  </label>
                  <div className="flex gap-2 mb-2">
                    <label className="px-3 py-2 border border-stone-300 border-dashed rounded-lg bg-stone-50 hover:bg-stone-100 cursor-pointer text-xs font-medium text-stone-700">
                      <span>📷 {uploading ? 'Uploading...' : 'Upload Photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleFileUpload}
                        disabled={uploading}
                      />
                    </label>
                    <input
                      type="url"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="Or enter image URL"
                      className="flex-1 px-3 py-1.5 text-xs border border-stone-300 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={addImageUrl}
                      className="px-3 py-1.5 text-xs font-medium bg-stone-100 hover:bg-stone-200 rounded-lg border border-stone-300"
                    >
                      Add
                    </button>
                  </div>
                  {images.length > 0 && (
                    <div className="grid grid-cols-4 gap-2">
                      {images.map((img, idx) => (
                        <div key={idx} className="relative group rounded-lg overflow-hidden border border-stone-200 aspect-video">
                          <img src={img} alt="hall" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => removeImage(idx)}
                            className="absolute top-1 right-1 bg-black/70 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px]"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Availability */}
                <div className="pt-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isAvailable}
                      onChange={(e) => setIsAvailable(e.target.checked)}
                      className="rounded text-amber-600 focus:ring-amber-500"
                    />
                    <span className="text-sm font-medium text-stone-800">
                      Available for Celebration Reservations
                    </span>
                  </label>
                </div>

                {/* Submit buttons */}
                <div className="flex justify-end gap-3 pt-4 border-t border-stone-200">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 rounded-xl transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-xl shadow-sm transition flex items-center gap-2"
                  >
                    {submitting && (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    )}
                    <span>{editingHall ? 'Save Hall Changes' : 'Create Banquet Hall'}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Confirm Deactivate Dialog */}
      <ConfirmDialog
        isOpen={confirmOpen}
        title="Deactivate Banquet Hall"
        message={`Are you sure you want to deactivate "${hallToDeactivate?.name}"? It will no longer be available for event bookings.`}
        confirmLabel="Deactivate"
        isDestructive
        onConfirm={handleDeactivate}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}

export default function AdminBanquetHallsPage() {
  return (
    <Suspense fallback={
      <div className="p-12 text-center text-stone-500">
        <div className="w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-sm">Loading banquet halls console...</p>
      </div>
    }>
      <AdminBanquetHallsContent />
    </Suspense>
  );
}
