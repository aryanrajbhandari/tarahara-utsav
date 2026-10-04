'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { adminApi, roomsApi } from '@/lib/api';
import EmptyState from '@/components/shared/EmptyState';
import ConfirmDialog from '@/components/shared/ConfirmDialog';

interface Hotel {
  id?: string;
  _id?: string;
  name: string;
  slug?: string;
  description: string;
  type: string;
  address: {
    street: string;
    city: string;
    state: string;
    country: string;
    zip_code: string;
    latitude?: number;
    longitude?: number;
  };
  amenities: string[];
  images: string[];
  cover_image?: string;
  sku?: string;
  star_rating: number;
  check_in_time: string;
  check_out_time: string;
  policies: Record<string, string>;
  is_active: boolean;
  is_featured: boolean;
  avg_rating?: number;
  review_count?: number;
}

interface Room {
  id?: string;
  _id?: string;
  hotel_id: string;
}

const HOTEL_TYPES = ['Luxury', 'Boutique', 'Resort', 'Villa', 'Standard', 'Hostel'];
const POPULAR_AMENITIES = ['WiFi', 'Swimming Pool', 'Spa & Wellness', 'Fitness Center', 'Restaurant', 'Bar', 'Free Parking', 'Room Service', 'Air Conditioning', 'Pet Friendly', 'Airport Shuttle'];

export default function AdminHotelsPage() {
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Modals state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingHotel, setEditingHotel] = useState<Hotel | null>(null);

  // Form Fields
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState('Luxury');
  const [starRating, setStarRating] = useState<number>(3);
  const [checkInTime, setCheckInTime] = useState('14:00');
  const [checkOutTime, setCheckOutTime] = useState('11:00');
  
  // Address Subfields
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [country, setCountry] = useState('Nepal');
  const [zipCode, setZipCode] = useState('');
  const [latitude, setLatitude] = useState<number | ''>('');
  const [longitude, setLongitude] = useState<number | ''>('');

  // Amenities & Images
  const [amenities, setAmenities] = useState<string[]>([]);
  const [images, setImages] = useState<string[]>([]);
  const [imageUrl, setImageUrl] = useState('');
  const [coverImage, setCoverImage] = useState('');
  
  // Policies (Cancellation, Pets, etc.)
  const [cancelPolicy, setCancelPolicy] = useState('Free cancellation up to 24 hours before check-in');
  const [petPolicy, setPetPolicy] = useState('Pets are allowed upon request');
  const [customPolicyKey, setCustomPolicyKey] = useState('');
  const [customPolicyValue, setCustomPolicyValue] = useState('');
  const [customPolicies, setCustomPolicies] = useState<Record<string, string>>({});

  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [sku, setSku] = useState('');

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [hotelToDeactivate, setHotelToDeactivate] = useState<Hotel | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);

  const generateSKU = () => {
    if (!name.trim()) {
      return toast.error('Please enter a hotel name first to generate an SKU.');
    }
    const words = name.trim().toUpperCase().split(/\s+/).filter(w => w.length > 0);
    let nameCode = '';
    if (words.length >= 2) {
      nameCode = words.map(w => w[0]).join('').slice(0, 4);
    } else {
      const word = words[0] || 'HTL';
      const consonants = word.replace(/[AEIOU]/g, '');
      nameCode = consonants.length >= 3 ? consonants.slice(0, 4) : word.slice(0, 4);
    }
    nameCode = nameCode.replace(/[^A-Z0-9]/g, '') || 'HTL';
    const randomDigits = Math.floor(100000 + Math.random() * 900000);
    const generated = `HTL-${nameCode}-${randomDigits}`;
    setSku(generated);
    toast.success(`SKU generated: ${generated}`);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [hotelsRes, roomsRes] = await Promise.all([
        adminApi.listHotels({ limit: 100 }),
        roomsApi.list({ limit: 1000 })
      ]);
      setHotels(hotelsRes.data.data ?? []);
      setRooms(roomsRes.data.data ?? []);
    } catch (err: any) {
      toast.error('Failed to load hotels configuration.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getRoomCount = (hotelId: string) => {
    return rooms.filter(r => r.hotel_id === hotelId).length;
  };

  const openCreateModal = () => {
    setEditingHotel(null);
    setName('');
    setDescription('');
    setType('Luxury');
    setStarRating(3);
    setCheckInTime('14:00');
    setCheckOutTime('11:00');
    setStreet('');
    setCity('');
    setState('');
    setCountry('Nepal');
    setZipCode('');
    setLatitude('');
    setLongitude('');
    setAmenities([]);
    setImages([]);
    setImageUrl('');
    setCoverImage('');
    setCancelPolicy('Free cancellation up to 24 hours before check-in');
    setPetPolicy('Pets are allowed upon request');
    setCustomPolicies({});
    setCustomPolicyKey('');
    setCustomPolicyValue('');
    setIsFeatured(false);
    setIsActive(true);
    setSku('');
    setModalOpen(true);
  };

  const openEditModal = (hotel: Hotel) => {
    setEditingHotel(hotel);
    setName(hotel.name);
    setDescription(hotel.description);
    setType(hotel.type);
    setStarRating(hotel.star_rating);
    setCheckInTime(hotel.check_in_time);
    setCheckOutTime(hotel.check_out_time);
    setStreet(hotel.address?.street ?? '');
    setCity(hotel.address?.city ?? '');
    setState(hotel.address?.state ?? '');
    setCountry(hotel.address?.country ?? 'Nepal');
    setZipCode(hotel.address?.zip_code ?? '');
    setLatitude(hotel.address?.latitude ?? '');
    setLongitude(hotel.address?.longitude ?? '');
    setAmenities(hotel.amenities ?? []);
    setImages(hotel.images ?? []);
    setImageUrl('');
    setCoverImage(hotel.cover_image ?? '');
    
    // Parse policies
    const cancel = hotel.policies?.cancellation ?? '';
    const pets = hotel.policies?.pets ?? '';
    setCancelPolicy(cancel);
    setPetPolicy(pets);
    
    // Custom policies (everything except cancellation/pets)
    const custom: Record<string, string> = {};
    if (hotel.policies) {
      Object.keys(hotel.policies).forEach(k => {
        if (k !== 'cancellation' && k !== 'pets') {
          custom[k] = hotel.policies[k];
        }
      });
    }
    setCustomPolicies(custom);
    setCustomPolicyKey('');
    setCustomPolicyValue('');

    setIsFeatured(hotel.is_featured);
    setIsActive(hotel.is_active);
    setSku(hotel.sku ?? '');
    setModalOpen(true);
  };

  const toggleAmenity = (amenity: string) => {
    setAmenities(prev =>
      prev.includes(amenity) ? prev.filter(a => a !== amenity) : [...prev, amenity]
    );
  };

  const addImage = () => {
    if (!imageUrl.trim()) return;
    setImages(prev => [...prev, imageUrl.trim()]);
    setImageUrl('');
  };

  const removeImage = (idx: number) => {
    setImages(prev => prev.filter((_, i) => i !== idx));
  };

  const addCustomPolicy = () => {
    if (!customPolicyKey.trim() || !customPolicyValue.trim()) {
      return toast.error('Please enter both policy label and rule.');
    }
    setCustomPolicies(prev => ({
      ...prev,
      [customPolicyKey.trim().toLowerCase()]: customPolicyValue.trim()
    }));
    setCustomPolicyKey('');
    setCustomPolicyValue('');
  };

  const removeCustomPolicy = (key: string) => {
    setCustomPolicies(prev => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, target: 'cover' | 'gallery') => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const file = files[0];
      const res = await adminApi.uploadImage(file, 'hotel');
      if (res.data && res.data.url) {
        if (target === 'cover') {
          setCoverImage(res.data.url);
        } else {
          setImages(prev => [...prev, res.data.url]);
        }
        toast.success('Image uploaded successfully!');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Image upload failed. Cloudinary integration error.');
      console.error(err);
    } finally {
      setUploading(false);
    }
  };

  const handleToggleFeatured = async (hotel: Hotel) => {
    const hotelId = hotel.id ?? hotel._id;
    if (!hotelId) return;
    setActionLoading(hotelId);
    try {
      const res = await adminApi.toggleHotelFeatured(hotelId);
      const updated = res.data;
      setHotels(prev => prev.map(h => ((h.id === hotelId || h._id === hotelId) ? { ...h, is_featured: updated.is_featured } : h)));
      toast.success(`Hotel ${updated.is_featured ? 'featured' : 'unfeatured'} successfully!`);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to toggle featured state.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteHotel = (hotel: Hotel) => {
    setHotelToDeactivate(hotel);
    setConfirmOpen(true);
  };

  const confirmDeleteHotel = async () => {
    if (!hotelToDeactivate) return;
    const hotelId = hotelToDeactivate.id ?? hotelToDeactivate._id;
    if (!hotelId) return;
    setActionLoading(hotelId);
    try {
      await adminApi.deleteHotel(hotelId);
      setHotels(prev => prev.map(h => ((h.id === hotelId || h._id === hotelId) ? { ...h, is_active: false } : h)));
      toast.success('Hotel deactivated successfully.');
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to deactivate hotel.');
    } finally {
      setActionLoading(null);
      setHotelToDeactivate(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !description.trim() || !type || !street.trim() || !city.trim() || !state.trim() || !country.trim() || !zipCode.trim()) {
      return toast.error('Please fill in all required fields (Name, Description, and full Address).');
    }

    setSubmitting(true);
    
    // Build policies dictionary
    const finalPolicies: Record<string, string> = {
      ...customPolicies,
    };
    if (cancelPolicy.trim()) finalPolicies['cancellation'] = cancelPolicy.trim();
    if (petPolicy.trim()) finalPolicies['pets'] = petPolicy.trim();

    const payload = {
      name,
      description,
      type,
      address: {
        street,
        city,
        state,
        country,
        zip_code: zipCode,
        latitude: latitude === '' ? undefined : Number(latitude),
        longitude: longitude === '' ? undefined : Number(longitude),
      },
      amenities,
      images,
      cover_image: coverImage || undefined,
      sku: sku.trim() || undefined,
      star_rating: starRating,
      check_in_time: checkInTime,
      check_out_time: checkOutTime,
      policies: finalPolicies,
      is_featured: isFeatured,
      is_active: isActive
    };

    try {
      const hotelId = editingHotel?.id ?? editingHotel?._id;
      if (editingHotel && hotelId) {
        const res = await adminApi.updateHotel(hotelId, payload);
        const updated = res.data;
        setHotels(prev => prev.map(h => ((h.id === hotelId || h._id === hotelId) ? updated : h)));
        toast.success('Hotel details updated successfully!');
      } else {
        const res = await adminApi.createHotel(payload);
        const created = res.data;
        setHotels(prev => [created, ...prev]);
        toast.success('Hotel registered successfully!');
      }
      setModalOpen(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to save hotel settings.');
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-7">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-serif text-3xl font-light">Hotel Properties</h1>
          <p className="text-stone-400 text-xs mt-1">Configure premium lodges, villas and resorts</p>
        </div>

        <button
          onClick={openCreateModal}
          className="bg-stone-900 text-amber-400 font-semibold py-2.5 px-5 rounded-xl border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all text-xs"
        >
          + Add Hotel
        </button>
      </div>

      {/* Table / Grid */}
      {loading ? (
        <div className="animate-pulse bg-white rounded-3xl h-64 border border-stone-200" />
      ) : hotels.length === 0 ? (
        <EmptyState
          icon="🏨"
          title="No hotels added yet"
          description="There are currently no hotels registered. Add your premium lodging properties to enable bookings."
          actionLabel="Add Hotel"
          onAction={openCreateModal}
          accentColor="amber"
        />
      ) : (
        <div className="bg-white border border-stone-200 rounded-3xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm admin-table border-collapse">
              <thead>
                <tr className="bg-stone-50/75 border-b border-stone-100 text-stone-500 text-left">
                  <th className="p-4 pl-6 font-medium text-xs uppercase tracking-wide">Property</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Type & SKU</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Status</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Rooms</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Featured</th>
                  <th className="p-4 pr-6 font-medium text-xs uppercase tracking-wide text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {hotels.map((hotel) => {
                  const hotelId = hotel.id ?? hotel._id ?? '';
                  const roomCount = getRoomCount(hotelId);
                  return (
                    <tr key={hotelId} className="hover:bg-stone-50/30 transition-colors">
                      <td className="p-4 pl-6">
                        <div className="flex items-center gap-3">
                          {hotel.cover_image ? (
                            <img src={hotel.cover_image} alt="" className="w-12 h-9 rounded-lg object-cover border border-stone-100" />
                          ) : (
                            <div className="w-12 h-9 rounded-lg bg-stone-100 flex items-center justify-center text-xs">🏨</div>
                          )}
                          <div>
                            <p className="font-semibold text-stone-900">{hotel.name}</p>
                            <p className="text-[10px] text-stone-400 capitalize">{hotel.address?.city}, {hotel.address?.country}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className="text-[10px] bg-stone-100 text-stone-500 font-semibold px-2 py-0.5 rounded-full capitalize block w-fit mb-1">{hotel.type}</span>
                        <span className="text-[10px] font-mono text-stone-400 uppercase">{hotel.sku || 'No SKU'}</span>
                      </td>
                      <td className="p-4">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          hotel.is_active ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-600 border border-red-200'
                        }`}>
                          {hotel.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="p-4 text-xs font-semibold text-stone-600">
                        {roomCount} {roomCount === 1 ? 'room' : 'rooms'}
                      </td>
                      <td className="p-4">
                        <button
                          disabled={actionLoading === hotelId}
                          onClick={() => handleToggleFeatured(hotel)}
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-full border transition-all ${
                            hotel.is_featured
                              ? 'bg-amber-400 border-amber-400 text-stone-950 font-semibold'
                              : 'bg-white border-stone-200 text-stone-400 hover:border-stone-300'
                          }`}
                        >
                          {actionLoading === hotelId ? '...' : hotel.is_featured ? 'Featured' : 'Toggle'}
                        </button>
                      </td>
                      <td className="p-4 pr-6 text-right space-x-3">
                        <button onClick={() => openEditModal(hotel)} className="text-amber-600 hover:text-amber-800 text-xs font-medium">Edit</button>
                        {hotel.is_active && (
                          <button onClick={() => handleDeleteHotel(hotel)} className="text-red-500 hover:text-red-700 text-xs font-medium">Deactivate</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Rebuild */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)} className="fixed inset-0 bg-stone-950/40 backdrop-blur-sm" />

            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border border-stone-200 rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl relative z-10 max-h-[90vh] flex flex-col"
            >
              {/* Modal Header */}
              <div className="px-6 py-5 border-b border-stone-100 flex justify-between items-center bg-stone-50/50">
                <div>
                  <h3 className="font-serif text-xl font-light">{editingHotel ? 'Edit Hotel Profile' : 'Register New Hotel'}</h3>
                  <p className="text-stone-400 text-[10px] mt-0.5">Configure property location, information, guidelines, and photo galleries</p>
                </div>
                <button onClick={() => setModalOpen(false)} className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 hover:bg-stone-200 transition-colors text-xs">✕</button>
              </div>

              {/* Form Content */}
              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
                
                {/* Core Hotel Info */}
                <div className="space-y-4">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-amber-600 border-b border-stone-100 pb-1">General Information</h4>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="col-span-2">
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Hotel Name *</label>
                      <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Royal Kathmandu Resort"
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Type *</label>
                      <select value={type} onChange={(e) => setType(e.target.value)}
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm bg-white outline-none focus:border-amber-400 transition">
                        {HOTEL_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Description *</label>
                    <textarea required value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="A short description summarizing the location, amenities and premium experience..."
                      className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Star Rating (1-5)</label>
                      <input type="number" min={1} max={5} value={starRating} onChange={(e) => setStarRating(Number(e.target.value))}
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Check-In Time</label>
                      <input type="text" value={checkInTime} onChange={(e) => setCheckInTime(e.target.value)} placeholder="e.g. 14:00"
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Check-Out Time</label>
                      <input type="text" value={checkOutTime} onChange={(e) => setCheckOutTime(e.target.value)} placeholder="e.g. 11:00"
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                  </div>

                  {/* SKU Field */}
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">SKU Code</label>
                    <p className="text-stone-400 text-[10px] mb-2">Configure a unique identifier for this hotel property. Auto-generated if left blank.</p>
                    <div className="flex gap-2">
                      <input type="text" value={sku} onChange={(e) => setSku(e.target.value)} placeholder="e.g. HTL-MRID-381920"
                        className="flex-1 border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition font-mono" />
                      <button type="button" onClick={generateSKU}
                        className="bg-stone-900 text-amber-400 border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all font-semibold text-xs px-4 rounded-xl whitespace-nowrap">
                        ⚡ Generate
                      </button>
                    </div>
                  </div>
                </div>

                {/* Location/Address Fields */}
                <div className="space-y-4">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-amber-600 border-b border-stone-100 pb-1">Location Address</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2">
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Street Address *</label>
                      <input type="text" required value={street} onChange={(e) => setStreet(e.target.value)} placeholder="e.g. 12 Baker Street"
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">City *</label>
                      <input type="text" required value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Dharan"
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">State / Province *</label>
                      <input type="text" required value={state} onChange={(e) => setState(e.target.value)} placeholder="e.g. Koshi"
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Country *</label>
                      <input type="text" required value={country} onChange={(e) => setCountry(e.target.value)} placeholder="e.g. Nepal"
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Zip / Postal Code *</label>
                      <input type="text" required value={zipCode} onChange={(e) => setZipCode(e.target.value)} placeholder="e.g. 56700"
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Latitude (optional)</label>
                      <input type="number" step="any" value={latitude} onChange={(e) => setLatitude(e.target.value === '' ? '' : Number(e.target.value))} placeholder="e.g. 26.8123"
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Longitude (optional)</label>
                      <input type="number" step="any" value={longitude} onChange={(e) => setLongitude(e.target.value === '' ? '' : Number(e.target.value))} placeholder="e.g. 87.2734"
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                  </div>
                </div>

                {/* Amenities */}
                <div className="space-y-3">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-amber-600 border-b border-stone-100 pb-1">Property Amenities</h4>
                  <div className="flex flex-wrap gap-2">
                    {POPULAR_AMENITIES.map(a => {
                      const active = amenities.includes(a);
                      return (
                        <button type="button" key={a} onClick={() => toggleAmenity(a)}
                          className={`text-xs px-3 py-1.5 rounded-full border transition-all ${
                            active ? 'bg-amber-400/10 border-amber-400 text-amber-800 font-medium' : 'bg-white border-stone-200 text-stone-500 hover:border-stone-300'
                          }`}>
                          {a}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Policies */}
                <div className="space-y-4">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-amber-600 border-b border-stone-100 pb-1">Hotel Rules & Policies</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Cancellation Policy</label>
                      <input type="text" value={cancelPolicy} onChange={(e) => setCancelPolicy(e.target.value)} placeholder="Cancellation guidelines..."
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Pets Policy</label>
                      <input type="text" value={petPolicy} onChange={(e) => setPetPolicy(e.target.value)} placeholder="Guidelines for pet lodging..."
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                  </div>

                  {/* Custom Policies List */}
                  <div className="space-y-2">
                    <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block">Additional Custom Policies</label>
                    {Object.keys(customPolicies).map((key) => (
                      <div key={key} className="flex justify-between items-center bg-stone-50 border border-stone-200 rounded-xl px-4 py-2 text-xs">
                        <span className="font-semibold text-stone-700 capitalize">{key}:</span>
                        <span className="text-stone-500 flex-1 ml-2 text-left">{customPolicies[key]}</span>
                        <button type="button" onClick={() => removeCustomPolicy(key)} className="text-red-500 font-bold hover:text-red-700 ml-2">✕</button>
                      </div>
                    ))}
                    <div className="flex gap-2">
                      <input type="text" value={customPolicyKey} onChange={(e) => setCustomPolicyKey(e.target.value)} placeholder="Label (e.g., smoking)"
                        className="w-1/3 border border-stone-200 rounded-xl px-4 py-2 text-xs outline-none focus:border-amber-400 transition" />
                      <input type="text" value={customPolicyValue} onChange={(e) => setCustomPolicyValue(e.target.value)} placeholder="Policy details..."
                        className="flex-1 border border-stone-200 rounded-xl px-4 py-2 text-xs outline-none focus:border-amber-400 transition" />
                      <button type="button" onClick={addCustomPolicy}
                        className="bg-stone-950 text-white font-semibold text-xs px-4 rounded-xl hover:bg-stone-800 transition">Add Rule</button>
                    </div>
                  </div>
                </div>

                {/* Images Upload & Gallery */}
                <div className="space-y-4">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-amber-600 border-b border-stone-100 pb-1">Media Gallery & Images</h4>
                  
                  {/* Cover Image */}
                  <div className="grid grid-cols-3 gap-4 items-center">
                    <div className="col-span-2">
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Cover Image URL</label>
                      <input type="url" value={coverImage} onChange={(e) => setCoverImage(e.target.value)} placeholder="https://example.com/cover.jpg"
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition mb-2" />
                      
                      <div className="flex items-center gap-2">
                        <label className="cursor-pointer border border-stone-200 text-xs font-semibold py-2 px-4 rounded-xl hover:bg-stone-50 transition block text-stone-600 bg-white">
                          📁 Choose Cover File
                          <input type="file" accept="image/*" onChange={(e) => handleFileUpload(e, 'cover')} className="hidden" />
                        </label>
                        {uploading && <span className="text-stone-400 text-xs animate-pulse">Uploading to Cloudinary...</span>}
                      </div>
                    </div>

                    <div className="w-full aspect-[4/3] rounded-2xl border border-stone-200 bg-stone-50 flex items-center justify-center overflow-hidden">
                      {coverImage ? (
                        <img src={coverImage} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-stone-300 text-xs">No Cover Image</span>
                      )}
                    </div>
                  </div>

                  {/* Gallery */}
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Gallery Images</label>
                    <div className="flex gap-2 mb-3">
                      <input type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="Paste additional image URL..."
                        className="flex-1 border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                      <button type="button" onClick={addImage}
                        className="bg-stone-900 text-amber-400 border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all font-semibold text-xs px-4 rounded-xl">Add</button>
                    </div>

                    <div className="flex items-center gap-2 mb-4">
                      <label className="cursor-pointer border border-stone-200 text-xs font-semibold py-2 px-4 rounded-xl hover:bg-stone-50 transition block text-stone-600 bg-white">
                        📷 Upload Gallery File
                        <input type="file" accept="image/*" onChange={(e) => handleFileUpload(e, 'gallery')} className="hidden" />
                      </label>
                    </div>

                    {images.length > 0 && (
                      <div className="flex gap-2.5 flex-wrap">
                        {images.map((img, i) => (
                          <div key={i} className="w-16 h-16 rounded-xl border border-stone-200 overflow-hidden relative group">
                            <img src={img} alt="" className="w-full h-full object-cover" />
                            <button type="button" onClick={() => removeImage(i)}
                              className="absolute inset-0 bg-red-600/70 text-white flex items-center justify-center font-bold text-xs opacity-0 group-hover:opacity-100 transition-opacity">✕</button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Flags */}
                <div className="flex gap-6 border-t border-stone-100 pt-5">
                  <label className="flex items-center gap-2 text-sm text-stone-700 cursor-pointer">
                    <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)}
                      className="rounded text-amber-500 focus:ring-amber-400 w-4 h-4 border-stone-300" />
                    Feature this hotel on home page
                  </label>
                  <label className="flex items-center gap-2 text-sm text-stone-700 cursor-pointer">
                    <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)}
                      className="rounded text-amber-500 focus:ring-amber-400 w-4 h-4 border-stone-300" />
                    Is Active (listed publicly)
                  </label>
                </div>

                {/* Footer buttons */}
                <div className="pt-4 border-t border-stone-100 flex justify-end gap-3 bg-white">
                  <button type="button" onClick={() => setModalOpen(false)}
                    className="border border-stone-200 text-stone-600 text-xs font-medium py-2.5 px-5 rounded-xl hover:bg-stone-50 transition-all">Cancel</button>
                  <button type="submit" disabled={submitting || uploading}
                    className="bg-stone-900 text-amber-400 border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all font-semibold text-xs py-2.5 px-6 rounded-xl disabled:opacity-40">
                    {submitting ? (editingHotel ? 'Saving…' : 'Registering…') : 'Save Property Details'}
                  </button>
                </div>

              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => {
          setConfirmOpen(false);
          setHotelToDeactivate(null);
        }}
        onConfirm={confirmDeleteHotel}
        title="Deactivate Hotel"
        message={`Are you sure you want to deactivate "${hotelToDeactivate?.name}"? All rooms configured under this hotel will also be affected.`}
        confirmText="Deactivate"
        cancelText="Cancel"
        isDestructive={true}
      />
    </div>
  );
}
