'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { adminApi, roomsApi } from '@/lib/api';
import EmptyState from '@/components/shared/EmptyState';
import ConfirmDialog from '@/components/shared/ConfirmDialog';

interface Room {
  id?: string;
  _id?: string;
  hotel_id: string;
  name: string;
  room_number: string;
  type: string;
  description: string;
  amenities: string[];
  max_guests: number;
  base_price: number;
  weekend_price?: number;
  size_sqm?: number;
  bed_type?: string;
  floor?: number;
  is_available: boolean;
  images: string[];
}

interface Hotel {
  id?: string;
  _id?: string;
  name: string;
}

const ROOM_TYPES = ['Standard', 'Deluxe', 'Executive', 'Suite', 'Penthouse', 'Family Room', 'Villa'];
const BED_TYPES = ['Single', 'Double', 'Queen', 'King', 'Twin', 'Two Double'];
const POPULAR_AMENITIES = ['WiFi', 'AC', 'TV', 'Minibar', 'Ocean View', 'Balcony', 'Safe', 'Desk', 'Jacuzzi', 'Room Service', 'Kitchenette'];

export default function AdminRoomsPage() {
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [selectedHotelId, setSelectedHotelId] = useState<string>('');
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loadingHotels, setLoadingHotels] = useState(true);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [roomIdToDeactivate, setRoomIdToDeactivate] = useState<string | null>(null);

  // Form Fields
  const [name, setName] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  const [type, setType] = useState('Standard');
  const [description, setDescription] = useState('');
  const [basePrice, setBasePrice] = useState<number>(100);
  const [weekendPrice, setWeekendPrice] = useState<number | ''>('');
  const [maxGuests, setMaxGuests] = useState<number>(2);
  const [sizeSqm, setSizeSqm] = useState<number | ''>('');
  const [bedType, setBedType] = useState('King');
  const [floor, setFloor] = useState<number | ''>('');
  const [amenities, setAmenities] = useState<string[]>([]);
  const [isAvailable, setIsAvailable] = useState(true);
  const [imageUrl, setImageUrl] = useState('');
  const [images, setImages] = useState<string[]>([]);
  
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    adminApi.listHotels({ limit: 100 })
      .then((res) => {
        const list = res.data.data ?? [];
        setHotels(list);
        if (list.length > 0) {
          const firstId = list[0].id ?? list[0]._id ?? '';
          setSelectedHotelId(firstId);
        }
      })
      .catch((err) => toast.error('Failed to load hotels list.'))
      .finally(() => setLoadingHotels(false));
  }, []);

  useEffect(() => {
    if (!selectedHotelId) return;
    setLoadingRooms(true);
    roomsApi.adminListRoomsForHotel(selectedHotelId)
      .then((res) => setRooms(res.data.data ?? []))
      .catch((err) => toast.error('Failed to load rooms for this hotel.'))
      .finally(() => setLoadingRooms(false));
  }, [selectedHotelId]);

  function openCreateModal() {
    setEditingRoom(null);
    setName('');
    setRoomNumber('');
    setType('Standard');
    setDescription('');
    setBasePrice(100);
    setWeekendPrice('');
    setMaxGuests(2);
    setSizeSqm('');
    setBedType('King');
    setFloor('');
    setAmenities([]);
    setIsAvailable(true);
    setImages([]);
    setImageUrl('');
    setModalOpen(true);
  }

  function openEditModal(room: Room) {
    setEditingRoom(room);
    setName(room.name);
    setRoomNumber(room.room_number);
    setType(room.type);
    setDescription(room.description);
    setBasePrice(room.base_price);
    setWeekendPrice(room.weekend_price ?? '');
    setMaxGuests(room.max_guests);
    setSizeSqm(room.size_sqm ?? '');
    setBedType(room.bed_type ?? 'King');
    setFloor(room.floor ?? '');
    setAmenities(room.amenities ?? []);
    setIsAvailable(room.is_available);
    setImages(room.images ?? []);
    setImageUrl('');
    setModalOpen(true);
  }

  const toggleAmenity = (name: string) => {
    setAmenities(prev =>
      prev.includes(name) ? prev.filter(x => x !== name) : [...prev, name]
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

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const file = files[0];
      const res = await adminApi.uploadImage(file, 'room');
      if (res.data && res.data.url) {
        setImages(prev => [...prev, res.data.url]);
        toast.success('Image uploaded successfully!');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Image upload failed. Cloudinary integration error.');
      console.error(err);
    } finally {
      setUploading(false);
    }
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !roomNumber.trim() || !type || basePrice <= 0 || !description.trim()) {
      return toast.error('Please fill in all required fields (Name, Room Number, Type, Base Price, and Description).');
    }

    setSubmitting(true);
    const payload = {
      hotel_id: selectedHotelId,
      name,
      room_number: roomNumber,
      type,
      description,
      amenities,
      max_guests: maxGuests,
      base_price: basePrice,
      weekend_price: weekendPrice === '' ? undefined : Number(weekendPrice),
      size_sqm: sizeSqm === '' ? undefined : Number(sizeSqm),
      bed_type: bedType,
      floor: floor === '' ? undefined : Number(floor),
      images,
      is_available: isAvailable,
    };

    try {
      const editingId = editingRoom?.id ?? editingRoom?._id;
      if (editingRoom && editingId) {
        const r = await roomsApi.adminUpdate(editingId, payload);
        setRooms(prev => prev.map(item => ((item.id === editingId || item._id === editingId) ? { ...item, ...r.data } : item)));
        toast.success('Room updated successfully!');
      } else {
        const r = await roomsApi.adminCreate(payload);
        setRooms(prev => [r.data, ...prev]);
        toast.success('Room created successfully!');
      }
      setModalOpen(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to save room details.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleDeleteRoom(id: string) {
    setRoomIdToDeactivate(id);
    setConfirmOpen(true);
  }

  async function confirmDeleteRoom() {
    if (!roomIdToDeactivate) return;
    const id = roomIdToDeactivate;
    setActionLoading(id);
    try {
      await roomsApi.adminDelete(id);
      setRooms(prev => prev.map(item => ((item.id === id || item._id === id) ? { ...item, is_available: false } : item)));
      toast.success('Room deactivated successfully.');
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to deactivate room.');
    } finally {
      setActionLoading(null);
      setRoomIdToDeactivate(null);
    }
  }

  return (
    <div className="p-7">
      {/* Header & Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-serif text-3xl font-light">Room Management</h1>
          <p className="text-stone-400 text-xs mt-1">Configure and manage hotel inventory</p>
        </div>

        <div className="flex items-center gap-3">
          {loadingHotels ? (
            <span className="text-xs text-stone-400">Loading hotels...</span>
          ) : (
            <select
              value={selectedHotelId}
              onChange={(e) => setSelectedHotelId(e.target.value)}
              className="border border-stone-200 rounded-xl px-4 py-2.5 text-sm bg-white outline-none focus:border-amber-400 transition"
            >
              {hotels.map((h) => {
                const hotelId = h.id ?? h._id ?? '';
                return (
                  <option key={hotelId} value={hotelId}>{h.name}</option>
                );
              })}
            </select>
          )}

          <button
            onClick={openCreateModal}
            disabled={!selectedHotelId}
            className="bg-stone-900 text-amber-400 font-semibold py-2.5 px-5 rounded-xl border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all text-xs disabled:opacity-40"
          >
            + Add Room
          </button>
        </div>
      </div>

      {/* Rooms Table / Grid */}
      {loadingRooms ? (
        <div className="animate-pulse bg-white rounded-3xl h-64 border border-stone-200" />
      ) : !selectedHotelId ? (
        <div className="text-center py-20 text-stone-400 bg-white border border-stone-200 rounded-3xl">
          <p className="text-3xl mb-3">🏨</p>
          <p>Please select or add a hotel first.</p>
        </div>
      ) : rooms.length === 0 ? (
        <EmptyState
          icon="🛏️"
          title="No rooms configured"
          description="This hotel does not have any rooms added to its inventory yet. Get started by configuring standard, deluxe or suite rooms."
          actionLabel="Add Room"
          onAction={openCreateModal}
          accentColor="amber"
        />
      ) : (
        <div className="bg-white border border-stone-200 rounded-3xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm admin-table border-collapse">
              <thead>
                <tr className="bg-stone-50/75 border-b border-stone-100 text-stone-500 text-left">
                  <th className="p-4 pl-6 font-medium text-xs uppercase tracking-wide">Room No.</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Name / Type</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Base Price</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Status</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Specs</th>
                  <th className="p-4 pr-6 font-medium text-xs uppercase tracking-wide text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {rooms.map((room) => {
                  const roomId = room.id ?? room._id ?? '';
                  return (
                    <tr key={roomId} className="hover:bg-stone-50/30 transition-colors">
                      <td className="p-4 pl-6 font-semibold text-stone-700">#{room.room_number}</td>
                      <td className="p-4">
                        <p className="font-medium text-sm text-stone-900">{room.name}</p>
                        <span className="text-[10px] bg-stone-100 text-stone-500 font-semibold px-2 py-0.5 rounded-full capitalize">{room.type}</span>
                      </td>
                      <td className="p-4 font-medium text-stone-900">रू {room.base_price.toLocaleString('ne-NP')}/night</td>
                      <td className="p-4">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          room.is_available ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-600 border border-red-200'
                        }`}>
                          {room.is_available ? 'Available' : 'Deactivated'}
                        </span>
                      </td>
                      <td className="p-4 text-xs text-stone-400">
                        Floor {room.floor || '—'} · {room.max_guests} Guests max · {room.bed_type}
                      </td>
                      <td className="p-4 pr-6 text-right space-x-2.5">
                        <button onClick={() => openEditModal(room)} className="text-amber-600 hover:text-amber-800 text-xs font-medium">Edit</button>
                        {room.is_available && (
                          <button
                            disabled={actionLoading === roomId}
                            onClick={() => handleDeleteRoom(roomId)}
                            className="text-red-500 hover:text-red-700 text-xs font-medium disabled:opacity-50"
                          >
                            {actionLoading === roomId ? '...' : 'Deactivate'}
                          </button>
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

      {/* Modal Dialog */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)} className="fixed inset-0 bg-stone-950/40 backdrop-blur-sm" />

            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border border-stone-200 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl relative z-10 max-h-[85vh] flex flex-col"
            >
              {/* Modal Header */}
              <div className="px-6 py-5 border-b border-stone-100 flex justify-between items-center bg-stone-50/50">
                <div>
                  <h3 className="font-serif text-xl font-light">{editingRoom ? 'Edit Room Settings' : 'Add New Inventory'}</h3>
                  <p className="text-stone-400 text-[10px] mt-0.5">Define room configurations, pricing and features</p>
                </div>
                <button onClick={() => setModalOpen(false)} className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 hover:bg-stone-200 transition-colors text-xs">✕</button>
              </div>

              {/* Modal Form Content */}
              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Room Name *</label>
                    <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Presidential King Suite"
                      className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Room Number *</label>
                    <input type="text" required value={roomNumber} onChange={(e) => setRoomNumber(e.target.value)} placeholder="e.g. 504"
                      className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Room Type *</label>
                    <select value={type} onChange={(e) => setType(e.target.value)}
                      className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm bg-white outline-none focus:border-amber-400 transition">
                      {ROOM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Bed Type</label>
                    <select value={bedType} onChange={(e) => setBedType(e.target.value)}
                      className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm bg-white outline-none focus:border-amber-400 transition">
                      {BED_TYPES.map(b => <option key={b} value={b}>{b}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Max Guests</label>
                    <input type="number" min={1} value={maxGuests} onChange={(e) => setMaxGuests(Number(e.target.value))}
                      className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Base Price (रू) *</label>
                    <input type="number" required min={1} value={basePrice} onChange={(e) => setBasePrice(Number(e.target.value))}
                      className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Weekend Price (रू)</label>
                    <input type="number" min={1} value={weekendPrice} onChange={(e) => setWeekendPrice(e.target.value === '' ? '' : Number(e.target.value))}
                      className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Size (sqm)</label>
                    <input type="number" min={1} value={sizeSqm} onChange={(e) => setSizeSqm(e.target.value === '' ? '' : Number(e.target.value))}
                      className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Floor Level</label>
                    <input type="number" value={floor} onChange={(e) => setFloor(e.target.value === '' ? '' : Number(e.target.value))}
                      className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                  </div>
                  <div className="flex items-center pt-5">
                    <label className="flex items-center gap-2 text-sm text-stone-700 cursor-pointer">
                      <input type="checkbox" checked={isAvailable} onChange={(e) => setIsAvailable(e.target.checked)}
                        className="rounded text-amber-500 focus:ring-amber-400 w-4 h-4 border-stone-300" />
                      Is available for booking
                    </label>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Description *</label>
                  <textarea required value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="Describe the room features..."
                    className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                </div>

                {/* Amenities checklist */}
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-2">Amenities</label>
                  <div className="flex flex-wrap gap-2">
                    {POPULAR_AMENITIES.map(a => {
                      const active = amenities.includes(a);
                      return (
                        <button type="button" key={a} onClick={() => toggleAmenity(a)}
                          className={`text-xs px-3 py-1.5 rounded-full border transition-all ${
                            active ? 'bg-amber-400/10 border-amber-400 text-amber-800' : 'bg-white border-stone-200 text-stone-500 hover:border-stone-300'
                          }`}>
                          {a}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Images array list */}
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Room Images</label>
                  <div className="flex gap-2">
                    <input type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="Paste image URL..."
                      className="flex-1 border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    <button type="button" onClick={addImage}
                      className="bg-stone-900 text-amber-400 border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all font-semibold text-xs px-4 rounded-xl">Add URL</button>
                  </div>
                  
                  <div className="mt-3">
                    <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Or Upload Image File</label>
                    <input type="file" accept="image/*" onChange={handleFileUpload} disabled={uploading}
                      className="text-xs text-stone-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-stone-100 file:text-stone-700 hover:file:bg-stone-200 cursor-pointer disabled:opacity-50" />
                    {uploading && <span className="text-xs text-stone-400 ml-2">Uploading to Cloudinary...</span>}
                  </div>

                  {images.length > 0 && (
                    <div className="flex gap-2.5 mt-3 flex-wrap">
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

                {/* Modal Footer actions */}
                <div className="pt-4 border-t border-stone-100 flex justify-end gap-3 bg-white">
                  <button type="button" onClick={() => setModalOpen(false)}
                    className="border border-stone-200 text-stone-600 text-xs font-medium py-2.5 px-5 rounded-xl hover:bg-stone-50 transition-all font-medium">Cancel</button>
                  <button type="submit" disabled={submitting || uploading}
                    className="bg-stone-900 text-amber-400 border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all font-semibold text-xs py-2.5 px-6 rounded-xl disabled:opacity-40">
                    {submitting ? (editingRoom ? 'Saving…' : 'Creating…') : 'Save Details'}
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
          setRoomIdToDeactivate(null);
        }}
        onConfirm={confirmDeleteRoom}
        title="Deactivate Room"
        message="Are you sure you want to deactivate this room? It will be marked as unavailable to the public for reservations."
        confirmText="Deactivate"
        cancelText="Cancel"
        isDestructive={true}
      />
    </div>
  );
}
