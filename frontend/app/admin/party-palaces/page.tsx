'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { adminApi } from '@/lib/api';
import EmptyState from '@/components/shared/EmptyState';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import type { PartyPalace } from '@/types';

const PALACE_TYPES = [
  'Party Palace',
  'Banquet Hall',
  'Open Celebration Lawn',
  'Marriage Palace',
  'Convention Center',
  'Resort Venue',
];

const CELEBRATION_AMENITIES = [
  'Air Conditioned Hall',
  'Bridal Suite / Dressing Room',
  'Stage & Mandap Setup',
  'In-house Catering Kitchen',
  'Generator Power Backup (24/7)',
  'Valet & Dedicated Parking',
  'Sound & DJ System',
  'Ambient & Mood Lighting',
  'Separate Dining Hall',
  'CCTV & Security Guard',
  'Open Lawn & Garden Area',
  'Wheelchair Accessible',
  'VIP Guest Lounge',
  'Hawan & Puja Space',
  'Cold Storage & Refrigerator',
];

export default function AdminPartyPalacesPage() {
  const [palaces, setPalaces] = useState<PartyPalace[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPalace, setEditingPalace] = useState<PartyPalace | null>(null);

  // Form Fields
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState('Party Palace');
  const [capacity, setCapacity] = useState<number>(500);
  const [eventStartTime, setEventStartTime] = useState('08:00 AM');
  const [eventEndTime, setEventEndTime] = useState('11:00 PM');
  const [cateringPolicy, setCateringPolicy] = useState('In-house & Outside Catering Permitted');

  // Address
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [country, setCountry] = useState('Nepal');
  const [zipCode, setZipCode] = useState('');

  // Amenities & Images
  const [amenities, setAmenities] = useState<string[]>([]);
  const [images, setImages] = useState<string[]>([]);
  const [imageUrl, setImageUrl] = useState('');
  const [coverImage, setCoverImage] = useState('');

  // Policies
  const [curfewPolicy, setCurfewPolicy] = useState('Music & DJ must be lowered by 10:00 PM as per local municipal rules');
  const [depositPolicy, setDepositPolicy] = useState('25% advance required to block dates, refundable up to 30 days prior');
  const [alcoholPolicy, setAlcoholPolicy] = useState('Allowed with legal municipal permits and responsible consumption');
  const [customPolicies, setCustomPolicies] = useState<Record<string, string>>({});
  const [customKey, setCustomKey] = useState('');
  const [customVal, setCustomVal] = useState('');

  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [sku, setSku] = useState('');

  // Confirm dialog
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [palaceToDeactivate, setPalaceToDeactivate] = useState<PartyPalace | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);

  const generateSKU = () => {
    if (!name.trim()) {
      toast.error('Please enter the party palace name first');
      return;
    }
    const clean = name.replace(/[^a-zA-Z0-9]/g, '').substring(0, 4).toUpperCase();
    const rand = Math.floor(1000 + Math.random() * 9000);
    setSku(`PAL-${clean || 'VN'}-${rand}`);
  };

  const loadPalaces = async () => {
    setLoading(true);
    try {
      const res = await adminApi.listPalaces({ limit: 100 });
      setPalaces(res.data.data ?? []);
    } catch {
      toast.error('Failed to load party palaces');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPalaces();
  }, []);

  const openCreateModal = () => {
    setEditingPalace(null);
    setName('');
    setDescription('');
    setType('Party Palace');
    setCapacity(500);
    setEventStartTime('08:00 AM');
    setEventEndTime('11:00 PM');
    setCateringPolicy('In-house & Outside Catering Permitted');
    setStreet('');
    setCity('Tarahara');
    setState('Koshi');
    setCountry('Nepal');
    setZipCode('56700');
    setAmenities(['Air Conditioned Hall', 'Stage & Mandap Setup', 'Generator Power Backup (24/7)', 'Separate Dining Hall']);
    setImages([]);
    setImageUrl('');
    setCoverImage('');
    setCurfewPolicy('Music & DJ must be lowered by 10:00 PM as per local municipal rules');
    setDepositPolicy('25% advance required to block dates');
    setAlcoholPolicy('Allowed with legal municipal permits');
    setCustomPolicies({});
    setIsFeatured(false);
    setIsActive(true);
    setSku('');
    setModalOpen(true);
  };

  const openEditModal = (p: PartyPalace) => {
    setEditingPalace(p);
    setName(p.name || '');
    setDescription(p.description || '');
    setType(p.type || 'Party Palace');
    setCapacity(p.capacity || 500);
    setEventStartTime(p.event_start_time || '08:00 AM');
    setEventEndTime(p.event_end_time || '11:00 PM');
    setCateringPolicy(p.catering_policy || 'In-house & Outside Catering Permitted');
    setStreet(p.address?.street || '');
    setCity(p.address?.city || '');
    setState(p.address?.state || '');
    setCountry(p.address?.country || 'Nepal');
    setZipCode(p.address?.zip_code || '');
    setAmenities(p.amenities || []);
    setImages(p.images || []);
    setImageUrl('');
    setCoverImage(p.cover_image || (p.images?.[0] ?? ''));
    setCurfewPolicy(p.policies?.curfew || 'Music cutoff at 10:00 PM');
    setDepositPolicy(p.policies?.deposit || '25% advance required');
    setAlcoholPolicy(p.policies?.alcohol || 'Permitted');
    const cust: Record<string, string> = { ...p.policies };
    delete cust.curfew;
    delete cust.deposit;
    delete cust.alcohol;
    setCustomPolicies(cust);
    setIsFeatured(!!p.is_featured);
    setIsActive(p.is_active !== false);
    setSku(p.sku || '');
    setModalOpen(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await adminApi.uploadImage(file, 'palace');
      const url = res.data.secure_url || res.data.url;
      if (url) {
        setImages((prev) => [...prev, url]);
        if (!coverImage) setCoverImage(url);
        toast.success('Venue photo uploaded successfully');
      }
    } catch {
      toast.error('Image upload failed. Check connection or try direct URL.');
    } finally {
      setUploading(false);
    }
  };

  const addImageUrl = () => {
    if (!imageUrl.trim()) return;
    setImages((prev) => [...prev, imageUrl.trim()]);
    if (!coverImage) setCoverImage(imageUrl.trim());
    setImageUrl('');
  };

  const removeImage = (index: number) => {
    const updated = images.filter((_, i) => i !== index);
    setImages(updated);
    if (coverImage === images[index]) {
      setCoverImage(updated[0] || '');
    }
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
    if (!name.trim()) return toast.error('Venue name is required');
    if (!street.trim() || !city.trim()) return toast.error('Street and City are required');
    if (capacity <= 0) return toast.error('Capacity must be greater than 0');

    setSubmitting(true);
    const payload = {
      name,
      description,
      type,
      capacity,
      event_start_time: eventStartTime,
      event_end_time: eventEndTime,
      catering_policy: cateringPolicy,
      address: {
        street,
        city,
        state,
        country,
        zip_code: zipCode,
      },
      amenities,
      images,
      cover_image: coverImage || images[0] || '',
      sku: sku || undefined,
      policies: {
        curfew: curfewPolicy,
        deposit: depositPolicy,
        alcohol: alcoholPolicy,
        ...customPolicies,
      },
      is_featured: isFeatured,
      is_active: isActive,
    };

    try {
      const pId = editingPalace?.id || editingPalace?._id;
      if (editingPalace && pId) {
        await adminApi.updatePalace(pId, payload);
        toast.success('Party Palace updated successfully');
      } else {
        await adminApi.createPalace(payload);
        toast.success('Party Palace created successfully');
      }
      setModalOpen(false);
      loadPalaces();
    } catch (err: unknown) {
      const errorMsg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Operation failed';
      toast.error(errorMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleFeatured = async (p: PartyPalace) => {
    const pId = p.id || p._id;
    if (!pId) return;
    setActionLoading(pId);
    try {
      await adminApi.togglePalaceFeatured(pId);
      toast.success(p.is_featured ? 'Removed from featured venues' : 'Marked as featured venue');
      loadPalaces();
    } catch {
      toast.error('Failed to toggle featured status');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeactivate = async () => {
    const pId = palaceToDeactivate?.id || palaceToDeactivate?._id;
    if (!pId) return;
    setActionLoading(pId);
    try {
      await adminApi.deletePalace(pId);
      toast.success('Party Palace deactivated');
      setConfirmOpen(false);
      loadPalaces();
    } catch {
      toast.error('Failed to deactivate party palace');
    } finally {
      setActionLoading(null);
    }
  };

  const filteredPalaces = palaces.filter((p) => {
    const matchesSearch =
      p.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.address?.city?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.sku?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = filterType === 'All' || p.type === filterType;
    const matchesStatus =
      filterStatus === 'All' ||
      (filterStatus === 'Active' && p.is_active) ||
      (filterStatus === 'Inactive' && !p.is_active);
    return matchesSearch && matchesType && matchesStatus;
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-stone-200/80 shadow-sm">
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900 tracking-tight flex items-center gap-2">
            <span>🏛️</span> Party Palaces & Celebration Venues
          </h1>
          <p className="text-stone-500 text-sm mt-1">
            Manage wedding venues, banquet halls, lawn grounds, and celebration complexes.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/admin/banquet-halls"
            className="px-4 py-2 text-sm font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-xl transition-colors flex items-center gap-2"
          >
            <span>🎪</span> Manage Halls →
          </Link>
          <button
            onClick={openCreateModal}
            className="px-4 py-2 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-xl shadow-sm transition-colors flex items-center gap-2"
          >
            <span>+</span> Add Party Palace
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-white p-4 rounded-xl border border-stone-200/70 shadow-xs">
        <div className="md:col-span-2">
          <input
            type="text"
            placeholder="Search by venue name, city, or SKU..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full px-3.5 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
          />
        </div>
        <div>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
          >
            <option value="All">All Venue Types</option>
            {PALACE_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
        <div>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active Only</option>
            <option value="Inactive">Inactive / Suspended</option>
          </select>
        </div>
      </div>

      {/* Main List Table */}
      {loading ? (
        <div className="bg-white p-12 rounded-2xl border border-stone-200 text-center">
          <div className="w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-stone-500 text-sm">Loading party palaces...</p>
        </div>
      ) : filteredPalaces.length === 0 ? (
        <EmptyState
          icon="🏛️"
          title="No Party Palaces Found"
          description={searchQuery ? 'Try adjusting your search query or filters.' : 'Get started by adding your first party palace or celebration venue.'}
          action={
            <button
              onClick={openCreateModal}
              className="mt-4 px-4 py-2 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-xl transition"
            >
              Add First Palace
            </button>
          }
        />
      ) : (
        <div className="bg-white rounded-2xl border border-stone-200/80 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-stone-700">
              <thead className="bg-stone-50 border-b border-stone-200 text-xs font-semibold text-stone-500 uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3.5">Venue Property</th>
                  <th className="px-4 py-3.5">Type & SKU</th>
                  <th className="px-4 py-3.5">Location</th>
                  <th className="px-4 py-3.5">Capacity</th>
                  <th className="px-4 py-3.5">Timings & Catering</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredPalaces.map((p) => {
                  const pId = p.id || p._id || '';
                  const img = p.cover_image || p.images?.[0] || '/images/default-palace.jpg';
                  return (
                    <tr key={pId} className="hover:bg-amber-50/30 transition-colors">
                      {/* Venue info */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={img}
                            alt={p.name}
                            className="w-14 h-14 rounded-lg object-cover bg-stone-100 border border-stone-200 shrink-0"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=300&q=80';
                            }}
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-stone-900">{p.name}</span>
                              {p.is_featured && (
                                <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 rounded">
                                  ★ Featured
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-stone-500 line-clamp-1 mt-0.5 max-w-xs">
                              {p.description || 'No description provided.'}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Type & SKU */}
                      <td className="px-4 py-4">
                        <span className="inline-block px-2.5 py-1 text-xs font-medium rounded-full bg-stone-100 text-stone-700">
                          {p.type || 'Party Palace'}
                        </span>
                        {p.sku && (
                          <div className="text-[11px] font-mono text-stone-400 mt-1">
                            {p.sku}
                          </div>
                        )}
                      </td>

                      {/* Location */}
                      <td className="px-4 py-4">
                        <div className="font-medium text-stone-800">
                          {p.address?.city || 'Tarahara'}, {p.address?.state || 'Koshi'}
                        </div>
                        <div className="text-xs text-stone-400 truncate max-w-[140px]">
                          {p.address?.street || 'N/A'}
                        </div>
                      </td>

                      {/* Capacity */}
                      <td className="px-4 py-4">
                        <div className="font-semibold text-stone-800 flex items-center gap-1.5">
                          <span>👥</span> {p.capacity || 500} guests
                        </div>
                      </td>

                      {/* Timings & Catering */}
                      <td className="px-4 py-4 text-xs">
                        <div className="text-stone-700 font-medium">
                          {p.event_start_time || '08:00 AM'} – {p.event_end_time || '11:00 PM'}
                        </div>
                        <div className="text-stone-400 mt-0.5 line-clamp-1 max-w-[160px]" title={p.catering_policy}>
                          {p.catering_policy || 'Catering Permitted'}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                            p.is_active
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {p.is_active ? 'Active' : 'Deactivated'}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {/* Toggle Featured */}
                          <button
                            title={p.is_featured ? 'Remove featured' : 'Make featured'}
                            onClick={() => handleToggleFeatured(p)}
                            disabled={actionLoading === pId}
                            className={`p-1.5 rounded-lg border transition ${
                              p.is_featured
                                ? 'bg-amber-100 border-amber-300 text-amber-700 hover:bg-amber-200'
                                : 'bg-white border-stone-200 text-stone-400 hover:text-amber-600 hover:border-amber-300'
                            }`}
                          >
                            ★
                          </button>

                          {/* Manage Halls link */}
                          <Link
                            href={`/admin/banquet-halls?palaceId=${pId}`}
                            className="px-2.5 py-1 text-xs font-medium bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200/60 rounded-lg transition"
                          >
                            Halls →
                          </Link>

                          {/* Edit */}
                          <button
                            onClick={() => openEditModal(p)}
                            className="px-2.5 py-1 text-xs font-medium bg-stone-100 text-stone-700 hover:bg-stone-200 rounded-lg transition"
                          >
                            Edit
                          </button>

                          {/* Deactivate */}
                          {p.is_active && (
                            <button
                              onClick={() => {
                                setPalaceToDeactivate(p);
                                setConfirmOpen(true);
                              }}
                              className="px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-lg transition"
                            >
                              Deactivate
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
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
              className="bg-white rounded-2xl shadow-xl w-full max-w-3xl overflow-hidden my-8"
            >
              <div className="px-6 py-4 border-b border-stone-200 flex justify-between items-center bg-stone-50">
                <h2 className="text-lg font-serif font-bold text-stone-900">
                  {editingPalace ? 'Edit Party Palace' : 'Add New Party Palace'}
                </h2>
                <button
                  onClick={() => setModalOpen(false)}
                  className="text-stone-400 hover:text-stone-700 text-xl font-bold"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
                {/* Basic Info */}
                <div className="space-y-4">
                  <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wider">
                    Basic Palace Information
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        Party Palace / Venue Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Royal Tarahara Party Palace & Banquet"
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        Venue Type
                      </label>
                      <select
                        value={type}
                        onChange={(e) => setType(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                      >
                        {PALACE_TYPES.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        Total Capacity (Guests) *
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="10000"
                        required
                        value={capacity}
                        onChange={(e) => setCapacity(Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        Event Start Time
                      </label>
                      <input
                        type="text"
                        value={eventStartTime}
                        onChange={(e) => setEventStartTime(e.target.value)}
                        placeholder="08:00 AM"
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        Event End Time
                      </label>
                      <input
                        type="text"
                        value={eventEndTime}
                        onChange={(e) => setEventEndTime(e.target.value)}
                        placeholder="11:00 PM"
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Catering Policy
                    </label>
                    <select
                      value={cateringPolicy}
                      onChange={(e) => setCateringPolicy(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                    >
                      <option value="In-house & Outside Catering Permitted">In-house & Outside Catering Permitted</option>
                      <option value="In-house Catering Only">Strictly In-house Catering Only</option>
                      <option value="Outside Catering Permitted Only">Outside Catering Only (Hire Venue Space)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Description & Highlights
                    </label>
                    <textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Grand celebration destination in Eastern Nepal featuring air-conditioned banquet halls, lush green mandap lawns, and ample parking..."
                      className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                    />
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex-1">
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        Palace SKU Code
                      </label>
                      <input
                        type="text"
                        value={sku}
                        onChange={(e) => setSku(e.target.value)}
                        placeholder="e.g. PAL-ROYA-8812"
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 font-mono"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={generateSKU}
                      className="mt-5 px-3 py-2 text-xs font-medium bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg border border-stone-300 transition"
                    >
                      Auto-generate SKU
                    </button>
                  </div>
                </div>

                {/* Location Address */}
                <div className="space-y-4 pt-4 border-t border-stone-200">
                  <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wider">
                    Location & Full Address
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        Street Address *
                      </label>
                      <input
                        type="text"
                        required
                        value={street}
                        onChange={(e) => setStreet(e.target.value)}
                        placeholder="e.g. Main Highway Chowk, Ward 3"
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        City / Town *
                      </label>
                      <input
                        type="text"
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="e.g. Tarahara / Itahari"
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        State / Province
                      </label>
                      <input
                        type="text"
                        value={state}
                        onChange={(e) => setState(e.target.value)}
                        placeholder="e.g. Koshi Province"
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        Country
                      </label>
                      <input
                        type="text"
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        Postal / ZIP Code
                      </label>
                      <input
                        type="text"
                        value={zipCode}
                        onChange={(e) => setZipCode(e.target.value)}
                        placeholder="56700"
                        className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Amenities checklist */}
                <div className="space-y-3 pt-4 border-t border-stone-200">
                  <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wider">
                    Party Palace Amenities & Facilities
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {CELEBRATION_AMENITIES.map((item) => (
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

                {/* Photos & Cover Image */}
                <div className="space-y-4 pt-4 border-t border-stone-200">
                  <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wider">
                    Venue Photos & Visuals
                  </h3>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <label className="flex items-center justify-center gap-2 px-4 py-2 border border-stone-300 border-dashed rounded-lg bg-stone-50 hover:bg-stone-100 cursor-pointer text-xs font-medium text-stone-700">
                      <span>📷 {uploading ? 'Uploading photo...' : 'Upload Venue Image'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleFileUpload}
                        disabled={uploading}
                      />
                    </label>
                    <div className="flex-1 flex gap-2">
                      <input
                        type="url"
                        value={imageUrl}
                        onChange={(e) => setImageUrl(e.target.value)}
                        placeholder="Or enter direct image URL (https://...)"
                        className="flex-1 px-3 py-2 text-xs border border-stone-300 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                      />
                      <button
                        type="button"
                        onClick={addImageUrl}
                        className="px-3 py-2 text-xs font-medium bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg border border-stone-300"
                      >
                        Add URL
                      </button>
                    </div>
                  </div>

                  {images.length > 0 && (
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                      {images.map((img, idx) => (
                        <div key={idx} className="relative group rounded-lg overflow-hidden border border-stone-200 aspect-video bg-stone-100">
                          <img src={img} alt="palace" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => removeImage(idx)}
                            className="absolute top-1 right-1 bg-black/70 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px] opacity-0 group-hover:opacity-100 transition"
                          >
                            ✕
                          </button>
                          <button
                            type="button"
                            onClick={() => setCoverImage(img)}
                            className={`absolute bottom-1 left-1 text-[9px] px-1.5 py-0.5 rounded font-semibold transition ${
                              coverImage === img ? 'bg-amber-500 text-white' : 'bg-black/60 text-white/80 hover:bg-black'
                            }`}
                          >
                            {coverImage === img ? 'Cover' : 'Set Cover'}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Policies */}
                <div className="space-y-4 pt-4 border-t border-stone-200">
                  <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wider">
                    Palace Policies & Celebration Guidelines
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        Curfew & Music Cutoff
                      </label>
                      <input
                        type="text"
                        value={curfewPolicy}
                        onChange={(e) => setCurfewPolicy(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs border border-stone-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        Deposit & Booking Advance
                      </label>
                      <input
                        type="text"
                        value={depositPolicy}
                        onChange={(e) => setDepositPolicy(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs border border-stone-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        Alcohol & Bar Policy
                      </label>
                      <input
                        type="text"
                        value={alcoholPolicy}
                        onChange={(e) => setAlcoholPolicy(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs border border-stone-300 rounded-lg"
                      />
                    </div>
                  </div>
                </div>

                {/* Status & Featured */}
                <div className="flex items-center gap-6 pt-4 border-t border-stone-200">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="rounded text-amber-600 focus:ring-amber-500"
                    />
                    <span className="text-sm font-medium text-stone-800">Active & Accepting Bookings</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isFeatured}
                      onChange={(e) => setIsFeatured(e.target.checked)}
                      className="rounded text-amber-600 focus:ring-amber-500"
                    />
                    <span className="text-sm font-medium text-stone-800">Featured on Homepage & Explore</span>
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
                    <span>{editingPalace ? 'Save Changes' : 'Create Party Palace'}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Confirm Deactivation Dialog */}
      <ConfirmDialog
        isOpen={confirmOpen}
        title="Deactivate Party Palace"
        message={`Are you sure you want to deactivate "${palaceToDeactivate?.name}"? It will no longer appear on public celebration venue listings.`}
        confirmLabel="Deactivate"
        isDestructive
        onConfirm={handleDeactivate}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
