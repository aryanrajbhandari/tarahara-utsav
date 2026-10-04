'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { adminApi } from '@/lib/api';
import EmptyState from '@/components/shared/EmptyState';
import ConfirmDialog from '@/components/shared/ConfirmDialog';

interface TicketCategory {
  name: string;
  price: number;
  total_quantity: number;
  available_quantity?: number;
  description?: string;
}

interface Event {
  id?: string;
  _id?: string;
  title: string;
  slug?: string;
  description: string;
  category: string;
  venue: string;
  address: {
    street: string;
    city: string;
    state: string;
    country: string;
    zip_code: string;
  };
  start_datetime: string;
  end_datetime: string;
  images: string[];
  cover_image?: string;
  ticket_categories: TicketCategory[];
  sku?: string;
  is_active: boolean;
  is_featured: boolean;
  organizer?: string;
  tags: string[];
}

interface Attendee {
  id?: string;
  _id?: string;
  ticket_number: string;
  attendee_name: string;
  attendee_email: string;
  category_name: string;
  quantity: number;
  total_price: number;
  status: string;
}

const EVENT_CATEGORIES = ['Music', 'Art', 'Food', 'Wellness', 'Sports', 'Conference', 'Festival', 'Workshop'];

export default function AdminEventsPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Modals state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);
  
  // Attendees Modal state
  const [attendeesModalOpen, setAttendeesModalOpen] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [selectedEventTitle, setSelectedEventTitle] = useState('');
  const [attendees, setAttendees] = useState<Attendee[]>([]);
  const [loadingAttendees, setLoadingAttendees] = useState(false);

  // Form Fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Music');
  const [venue, setVenue] = useState('');
  const [organizer, setOrganizer] = useState('');
  const [startDatetime, setStartDatetime] = useState('');
  const [endDatetime, setEndDatetime] = useState('');
  
  // Address Fields
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [country, setCountry] = useState('Nepal');
  const [zipCode, setZipCode] = useState('');

  // Images & Tags
  const [images, setImages] = useState<string[]>([]);
  const [imageUrl, setImageUrl] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [tagsInput, setTagsInput] = useState('');

  // Ticket Categories (Dynamic list)
  const [ticketCategories, setTicketCategories] = useState<TicketCategory[]>([]);
  const [ticketName, setTicketName] = useState('General Admission');
  const [ticketPrice, setTicketPrice] = useState<number>(20);
  const [ticketQty, setTicketQty] = useState<number>(100);
  const [ticketDesc, setTicketDesc] = useState('');

  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [sku, setSku] = useState('');

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [eventToDeactivate, setEventToDeactivate] = useState<Event | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);

  const generateSKU = () => {
    if (!title.trim()) {
      return toast.error('Please enter an event title first to generate an SKU.');
    }
    const words = title.trim().toUpperCase().split(/\s+/).filter(w => w.length > 0);
    let nameCode = '';
    if (words.length >= 2) {
      nameCode = words.map(w => w[0]).join('').slice(0, 4);
    } else {
      const word = words[0] || 'EVT';
      const consonants = word.replace(/[AEIOU]/g, '');
      nameCode = consonants.length >= 3 ? consonants.slice(0, 4) : word.slice(0, 4);
    }
    nameCode = nameCode.replace(/[^A-Z0-9]/g, '') || 'EVT';
    const randomDigits = Math.floor(100000 + Math.random() * 900000);
    const generated = `EVT-${nameCode}-${randomDigits}`;
    setSku(generated);
    toast.success(`SKU generated: ${generated}`);
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const res = await adminApi.listEvents({ limit: 100 });
      setEvents(res.data.data ?? []);
    } catch (err: any) {
      toast.error('Failed to load events.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingEvent(null);
    setTitle('');
    setDescription('');
    setCategory('Music');
    setVenue('');
    setOrganizer('');
    setStartDatetime('');
    setEndDatetime('');
    setStreet('');
    setCity('');
    setState('');
    setCountry('Nepal');
    setZipCode('');
    setImages([]);
    setImageUrl('');
    setCoverImage('');
    setTagsInput('');
    setTicketCategories([
      { name: 'General Admission', price: 20, total_quantity: 100, available_quantity: 100 }
    ]);
    setIsFeatured(false);
    setIsActive(true);
    setSku('');
    setModalOpen(true);
  };

  const openEditModal = (event: Event) => {
    setEditingEvent(event);
    setTitle(event.title);
    setDescription(event.description);
    setCategory(event.category);
    setVenue(event.venue);
    setOrganizer(event.organizer ?? '');
    
    // Format dates to datetime-local expected format (YYYY-MM-DDTHH:MM)
    if (event.start_datetime) {
      const sDate = new Date(event.start_datetime);
      setStartDatetime(new Date(sDate.getTime() - sDate.getTimezoneOffset() * 60000).toISOString().slice(0, 16));
    } else {
      setStartDatetime('');
    }
    if (event.end_datetime) {
      const eDate = new Date(event.end_datetime);
      setEndDatetime(new Date(eDate.getTime() - eDate.getTimezoneOffset() * 60000).toISOString().slice(0, 16));
    } else {
      setEndDatetime('');
    }

    setStreet(event.address?.street ?? '');
    setCity(event.address?.city ?? '');
    setState(event.address?.state ?? '');
    setCountry(event.address?.country ?? 'Nepal');
    setZipCode(event.address?.zip_code ?? '');
    
    setImages(event.images ?? []);
    setImageUrl('');
    setCoverImage(event.cover_image ?? '');
    setTagsInput((event.tags ?? []).join(', '));
    setTicketCategories(event.ticket_categories ?? []);
    
    setIsFeatured(event.is_featured);
    setIsActive(event.is_active);
    setSku(event.sku ?? '');
    setModalOpen(true);
  };

  const openAttendeesModal = async (event: Event) => {
    const eventId = event.id ?? event._id;
    if (!eventId) return;
    setSelectedEventId(eventId);
    setSelectedEventTitle(event.title);
    setAttendeesModalOpen(true);
    setLoadingAttendees(true);
    try {
      const res = await adminApi.listEventAttendees(eventId);
      setAttendees(res.data.data ?? []);
    } catch (err) {
      toast.error('Failed to load attendees list.');
      console.error(err);
    } finally {
      setLoadingAttendees(false);
    }
  };

  const addImage = () => {
    if (!imageUrl.trim()) return;
    setImages(prev => [...prev, imageUrl.trim()]);
    setImageUrl('');
  };

  const removeImage = (idx: number) => {
    setImages(prev => prev.filter((_, i) => i !== idx));
  };

  const addTicketCategory = () => {
    if (!ticketName.trim()) return toast.error('Ticket category name is required.');
    if (ticketPrice < 0) return toast.error('Ticket price cannot be negative.');
    if (ticketQty <= 0) return toast.error('Quantity must be greater than zero.');

    const newCat: TicketCategory = {
      name: ticketName.trim(),
      price: ticketPrice,
      total_quantity: ticketQty,
      available_quantity: ticketQty,
      description: ticketDesc.trim() || undefined
    };

    setTicketCategories(prev => [...prev, newCat]);
    setTicketName('');
    setTicketPrice(0);
    setTicketQty(100);
    setTicketDesc('');
  };

  const removeTicketCategory = (idx: number) => {
    setTicketCategories(prev => prev.filter((_, i) => i !== idx));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, target: 'cover' | 'gallery') => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const file = files[0];
      const res = await adminApi.uploadImage(file, 'event');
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

  const handleToggleFeatured = async (event: Event) => {
    const eventId = event.id ?? event._id;
    if (!eventId) return;
    setActionLoading(eventId);
    try {
      // Toggle featured via CMS API
      const res = await adminApi.toggleFeatured({
        target_id: eventId,
        target_type: 'event',
        is_featured: !event.is_featured
      });
      setEvents(prev => prev.map(e => ((e.id === eventId || e._id === eventId) ? { ...e, is_featured: !e.is_featured } : e)));
      toast.success(`Event ${!event.is_featured ? 'featured' : 'unfeatured'} successfully!`);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to toggle featured state.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteEvent = (event: Event) => {
    setEventToDeactivate(event);
    setConfirmOpen(true);
  };

  const confirmDeleteEvent = async () => {
    if (!eventToDeactivate) return;
    const eventId = eventToDeactivate.id ?? eventToDeactivate._id;
    if (!eventId) return;
    setActionLoading(eventId);
    try {
      await adminApi.deleteEvent(eventId);
      setEvents(prev => prev.map(e => ((e.id === eventId || e._id === eventId) ? { ...e, is_active: false } : e)));
      toast.success('Event deactivated successfully.');
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to deactivate event.');
    } finally {
      setActionLoading(null);
      setEventToDeactivate(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim() || !category || !venue.trim() || !street.trim() || !city.trim() || !state.trim() || !country.trim() || !zipCode.trim() || !startDatetime || !endDatetime) {
      return toast.error('Please fill in all required fields.');
    }
    if (ticketCategories.length === 0) {
      return toast.error('Please add at least one ticket category (e.g. Standard Admission).');
    }

    setSubmitting(true);
    
    // Parse tags
    const tags = tagsInput.split(',').map(t => t.trim()).filter(t => t !== '');

    const payload = {
      title,
      description,
      category,
      venue,
      address: {
        street,
        city,
        state,
        country,
        zip_code: zipCode,
      },
      start_datetime: new Date(startDatetime).toISOString(),
      end_datetime: new Date(endDatetime).toISOString(),
      images,
      cover_image: coverImage || undefined,
      sku: sku.trim() || undefined,
      ticket_categories: ticketCategories,
      organizer: organizer.trim() || undefined,
      tags,
      is_featured: isFeatured,
      is_active: isActive
    };

    try {
      const eventId = editingEvent?.id ?? editingEvent?._id;
      if (editingEvent && eventId) {
        const res = await adminApi.updateEvent(eventId, payload);
        const updated = res.data;
        setEvents(prev => prev.map(e => ((e.id === eventId || e._id === eventId) ? updated : e)));
        toast.success('Event details updated successfully!');
      } else {
        const res = await adminApi.createEvent(payload);
        const created = res.data;
        setEvents(prev => [created, ...prev]);
        toast.success('Event scheduled successfully!');
      }
      setModalOpen(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to save event configurations.');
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
          <h1 className="font-serif text-3xl font-light">Events & Festivals</h1>
          <p className="text-stone-400 text-xs mt-1">Manage concerts, exhibitions, entry passes and reservations</p>
        </div>

        <button
          onClick={openCreateModal}
          className="bg-stone-900 text-amber-400 font-semibold py-2.5 px-5 rounded-xl border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all text-xs"
        >
          + Add Event
        </button>
      </div>

      {/* Events Table */}
      {loading ? (
        <div className="animate-pulse bg-white rounded-3xl h-64 border border-stone-200" />
      ) : events.length === 0 ? (
        <EmptyState
          icon="🎫"
          title="No events scheduled yet"
          description="There are currently no events registered on the platform. Add upcoming concerts, festivals or workshops to start ticket sales."
          actionLabel="Add Event"
          onAction={openCreateModal}
          accentColor="amber"
        />
      ) : (
        <div className="bg-white border border-stone-200 rounded-3xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm admin-table border-collapse">
              <thead>
                <tr className="bg-stone-50/75 border-b border-stone-100 text-stone-500 text-left">
                  <th className="p-4 pl-6 font-medium text-xs uppercase tracking-wide">Event Title</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Category & SKU</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Date & Time</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Status</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Featured</th>
                  <th className="p-4 pr-6 font-medium text-xs uppercase tracking-wide text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {events.map((event) => {
                  const eventId = event.id ?? event._id ?? '';
                  const formattedDate = event.start_datetime
                    ? new Date(event.start_datetime).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
                    : '—';
                  return (
                    <tr key={eventId} className="hover:bg-stone-50/30 transition-colors">
                      <td className="p-4 pl-6">
                        <div className="flex items-center gap-3">
                          {event.cover_image ? (
                            <img src={event.cover_image} alt="" className="w-12 h-9 rounded-lg object-cover border border-stone-100" />
                          ) : (
                            <div className="w-12 h-9 rounded-lg bg-stone-100 flex items-center justify-center text-xs">🎟️</div>
                          )}
                          <div>
                            <p className="font-semibold text-stone-900">{event.title}</p>
                            <p className="text-[10px] text-stone-400 capitalize">{event.venue}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className="text-[10px] bg-stone-100 text-stone-500 font-semibold px-2 py-0.5 rounded-full capitalize block w-fit mb-1">{event.category}</span>
                        <span className="text-[10px] font-mono text-stone-400 uppercase">{event.sku || 'No SKU'}</span>
                      </td>
                      <td className="p-4 text-xs text-stone-600">
                        <p className="font-medium text-stone-900">{formattedDate}</p>
                        <p className="text-[10px] text-stone-400">
                          {event.start_datetime ? new Date(event.start_datetime).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : ''}
                        </p>
                      </td>
                      <td className="p-4">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          event.is_active ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-600 border border-red-200'
                        }`}>
                          {event.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="p-4">
                        <button
                          disabled={actionLoading === eventId}
                          onClick={() => handleToggleFeatured(event)}
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-full border transition-all ${
                            event.is_featured
                              ? 'bg-amber-400 border-amber-400 text-stone-950 font-semibold'
                              : 'bg-white border-stone-200 text-stone-400 hover:border-stone-300'
                          }`}
                        >
                          {actionLoading === eventId ? '...' : event.is_featured ? 'Featured' : 'Toggle'}
                        </button>
                      </td>
                      <td className="p-4 pr-6 text-right space-x-3">
                        <button onClick={() => openAttendeesModal(event)} className="text-stone-600 hover:text-stone-900 text-xs font-semibold underline">Attendees</button>
                        <button onClick={() => openEditModal(event)} className="text-amber-600 hover:text-amber-800 text-xs font-medium">Edit</button>
                        {event.is_active && (
                          <button onClick={() => handleDeleteEvent(event)} className="text-red-500 hover:text-red-700 text-xs font-medium">Deactivate</button>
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

      {/* Main Event Form Modal */}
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
                  <h3 className="font-serif text-xl font-light">{editingEvent ? 'Edit Event Schedule' : 'Schedule New Event'}</h3>
                  <p className="text-stone-400 text-[10px] mt-0.5">Configure ticket tiers, pricing, venue location and timeline details</p>
                </div>
                <button onClick={() => setModalOpen(false)} className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 hover:bg-stone-200 transition-colors text-xs">✕</button>
              </div>

              {/* Form Content */}
              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
                
                {/* Core Event Info */}
                <div className="space-y-4">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-amber-600 border-b border-stone-100 pb-1">Event Basics</h4>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="col-span-2">
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Event Title *</label>
                      <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Dharan Music Festival 2026"
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Category *</label>
                      <select value={category} onChange={(e) => setCategory(e.target.value)}
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm bg-white outline-none focus:border-amber-400 transition">
                        {EVENT_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Description *</label>
                    <textarea required value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="A brief summary about the event schedule, activities, bands performing, etc..."
                      className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div className="col-span-2">
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Venue / Hall *</label>
                      <input type="text" required value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="e.g. Kathmandu Convention Hall"
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Organizer</label>
                      <input type="text" value={organizer} onChange={(e) => setOrganizer(e.target.value)} placeholder="e.g. Ktm Events Ltd"
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Start Date & Time *</label>
                      <input type="datetime-local" required value={startDatetime} onChange={(e) => setStartDatetime(e.target.value)}
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">End Date & Time *</label>
                      <input type="datetime-local" required value={endDatetime} onChange={(e) => setEndDatetime(e.target.value)}
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                  </div>

                  {/* SKU Field */}
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">SKU Code</label>
                    <p className="text-stone-400 text-[10px] mb-2">Configure a unique identifier for this event. Auto-generated if left blank.</p>
                    <div className="flex gap-2">
                      <input type="text" value={sku} onChange={(e) => setSku(e.target.value)} placeholder="e.g. EVT-JMF-381920"
                        className="flex-1 border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition font-mono" />
                      <button type="button" onClick={generateSKU}
                        className="bg-stone-900 text-amber-400 border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all font-semibold text-xs px-4 rounded-xl whitespace-nowrap">
                        ⚡ Generate
                      </button>
                    </div>
                  </div>
                </div>

                {/* Location Address */}
                <div className="space-y-4">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-amber-600 border-b border-stone-100 pb-1">Venue Address Details</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2">
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Street Address *</label>
                      <input type="text" required value={street} onChange={(e) => setStreet(e.target.value)} placeholder="e.g. 5 Highway Road"
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">City *</label>
                      <input type="text" required value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Kathmandu"
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">State / Province *</label>
                      <input type="text" required value={state} onChange={(e) => setState(e.target.value)} placeholder="e.g. Sunsari"
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Country *</label>
                      <input type="text" required value={country} onChange={(e) => setCountry(e.target.value)} placeholder="e.g. Nepal"
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Zip Code *</label>
                      <input type="text" required value={zipCode} onChange={(e) => setZipCode(e.target.value)} placeholder="e.g. 56705"
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                  </div>
                </div>

                {/* Ticket Categories */}
                <div className="space-y-4">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-amber-600 border-b border-stone-100 pb-1">Ticket Categories *</h4>
                  
                  {/* Dynamic Category List */}
                  {ticketCategories.map((cat, idx) => (
                    <div key={idx} className="flex justify-between items-center bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 text-xs">
                      <div>
                        <span className="font-semibold text-stone-900 text-sm block">{cat.name}</span>
                        <span className="text-stone-400 text-[10px] block mt-0.5">{cat.description || 'No description provided'}</span>
                      </div>
                      <div className="text-right space-y-1 ml-4">
                        <span className="font-bold text-stone-900 text-sm block">Rs. {cat.price}</span>
                        <span className="text-stone-500 text-[10px] block">Qty: {cat.total_quantity}</span>
                      </div>
                      <button type="button" onClick={() => removeTicketCategory(idx)} className="text-red-500 font-bold hover:text-red-700 ml-4">✕</button>
                    </div>
                  ))}

                  {/* Add Ticket Category Form */}
                  <div className="border border-dashed border-stone-200 rounded-2xl p-4 bg-stone-50/20 space-y-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Add Ticket Tier</p>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="col-span-2">
                        <label className="text-[9px] font-bold text-stone-400 block mb-0.5">Tier Name</label>
                        <input type="text" value={ticketName} onChange={(e) => setTicketName(e.target.value)} placeholder="e.g. VIP Pass"
                          className="w-full border border-stone-200 rounded-lg px-3 py-1.5 text-xs outline-none focus:border-amber-400 transition" />
                      </div>
                      <div>
                        <label className="text-[9px] font-bold text-stone-400 block mb-0.5">Price (Rs.)</label>
                        <input type="number" min={0} value={ticketPrice} onChange={(e) => setTicketPrice(Number(e.target.value))}
                          className="w-full border border-stone-200 rounded-lg px-3 py-1.5 text-xs outline-none focus:border-amber-400 transition" />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-3 items-end">
                      <div>
                        <label className="text-[9px] font-bold text-stone-400 block mb-0.5">Capacity (Qty)</label>
                        <input type="number" min={1} value={ticketQty} onChange={(e) => setTicketQty(Number(e.target.value))}
                          className="w-full border border-stone-200 rounded-lg px-3 py-1.5 text-xs outline-none focus:border-amber-400 transition" />
                      </div>
                      <div className="col-span-2 flex gap-2">
                        <div className="flex-1">
                          <label className="text-[9px] font-bold text-stone-400 block mb-0.5">Description (optional)</label>
                          <input type="text" value={ticketDesc} onChange={(e) => setTicketDesc(e.target.value)} placeholder="Includes free drink..."
                            className="w-full border border-stone-200 rounded-lg px-3 py-1.5 text-xs outline-none focus:border-amber-400 transition" />
                        </div>
                        <button type="button" onClick={addTicketCategory}
                          className="bg-stone-900 hover:bg-stone-800 text-white font-semibold text-xs px-4 rounded-lg transition h-[32px]">Add Tier</button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Media Upload */}
                <div className="space-y-4">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-amber-600 border-b border-stone-100 pb-1">Media & Cover Image</h4>
                  <div className="grid grid-cols-3 gap-4 items-center">
                    <div className="col-span-2">
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Cover Image URL</label>
                      <input type="url" value={coverImage} onChange={(e) => setCoverImage(e.target.value)} placeholder="Paste banner image URL..."
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition mb-2" />
                      
                      <div className="flex items-center gap-2">
                        <label className="cursor-pointer border border-stone-200 text-xs font-semibold py-2 px-4 rounded-xl hover:bg-stone-50 transition block text-stone-600 bg-white">
                          📁 Choose Banner File
                          <input type="file" accept="image/*" onChange={(e) => handleFileUpload(e, 'cover')} className="hidden" />
                        </label>
                        {uploading && <span className="text-stone-400 text-xs animate-pulse">Uploading...</span>}
                      </div>
                    </div>

                    <div className="w-full aspect-[16/9] rounded-2xl border border-stone-200 bg-stone-50 flex items-center justify-center overflow-hidden">
                      {coverImage ? (
                        <img src={coverImage} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-stone-300 text-[10px]">No Banner Image</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Gallery Image URLs</label>
                    <div className="flex gap-2 mb-2">
                      <input type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="Paste additional image URL..."
                        className="flex-1 border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                      <button type="button" onClick={addImage}
                        className="bg-stone-900 text-amber-400 border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all font-semibold text-xs px-4 rounded-xl">Add</button>
                    </div>

                    <div className="flex items-center gap-2 mb-3">
                      <label className="cursor-pointer border border-stone-200 text-xs font-semibold py-2 px-4 rounded-xl hover:bg-stone-50 transition block text-stone-600 bg-white">
                        📷 Upload Gallery File
                        <input type="file" accept="image/*" onChange={(e) => handleFileUpload(e, 'gallery')} className="hidden" />
                      </label>
                    </div>

                    {images.length > 0 && (
                      <div className="flex gap-2 flex-wrap">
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

                {/* Tags */}
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Tags / Keywords (comma separated)</label>
                  <input type="text" value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} placeholder="e.g. music, concert, EDM, KTM, live"
                    className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                </div>

                {/* Flags */}
                <div className="flex gap-6 border-t border-stone-100 pt-5">
                  <label className="flex items-center gap-2 text-sm text-stone-700 cursor-pointer">
                    <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)}
                      className="rounded text-amber-500 focus:ring-amber-400 w-4 h-4 border-stone-300" />
                    Feature event on landing page
                  </label>
                  <label className="flex items-center gap-2 text-sm text-stone-700 cursor-pointer">
                    <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)}
                      className="rounded text-amber-500 focus:ring-amber-400 w-4 h-4 border-stone-300" />
                    Is Active (Open for booking)
                  </label>
                </div>

                {/* Footer buttons */}
                <div className="pt-4 border-t border-stone-100 flex justify-end gap-3 bg-white">
                  <button type="button" onClick={() => setModalOpen(false)}
                    className="border border-stone-200 text-stone-600 text-xs font-medium py-2.5 px-5 rounded-xl hover:bg-stone-50 transition-all">Cancel</button>
                  <button type="submit" disabled={submitting || uploading}
                    className="bg-stone-900 text-amber-400 border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all font-semibold text-xs py-2.5 px-6 rounded-xl disabled:opacity-40">
                    {submitting ? 'Scheduling…' : 'Save Event Details'}
                  </button>
                </div>

              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Attendees List Viewer Modal */}
      <AnimatePresence>
        {attendeesModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setAttendeesModalOpen(false)} className="fixed inset-0 bg-stone-950/40 backdrop-blur-sm" />

            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border border-stone-200 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl relative z-10 max-h-[80vh] flex flex-col"
            >
              {/* Modal Header */}
              <div className="px-6 py-5 border-b border-stone-100 flex justify-between items-center bg-stone-50/50">
                <div>
                  <h3 className="font-serif text-lg">Event Attendees</h3>
                  <p className="text-stone-400 text-[10px] mt-0.5">List of verified ticket holders for: <span className="font-semibold text-stone-700">{selectedEventTitle}</span></p>
                </div>
                <button onClick={() => setAttendeesModalOpen(false)} className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 hover:bg-stone-200 transition-colors text-xs">✕</button>
              </div>

              {/* Modal Content */}
              <div className="flex-1 overflow-y-auto p-6">
                {loadingAttendees ? (
                  <div className="flex flex-col items-center justify-center py-20 space-y-3">
                    <div className="w-6 h-6 border-2 border-stone-800 border-t-transparent rounded-full animate-spin"></div>
                    <span className="text-xs text-stone-400 animate-pulse">Loading attendees...</span>
                  </div>
                ) : attendees.length === 0 ? (
                  <div className="text-center py-16 text-stone-400">
                    <p className="text-3xl mb-2">🎟️</p>
                    <p className="text-sm">No ticket holders found for this event yet.</p>
                  </div>
                ) : (
                  <div className="border border-stone-200 rounded-2xl overflow-hidden">
                    <table className="w-full text-sm border-collapse text-left">
                      <thead>
                        <tr className="bg-stone-50 border-b border-stone-100 text-stone-500 font-medium text-xs">
                          <th className="p-3">Ticket No</th>
                          <th className="p-3">Attendee</th>
                          <th className="p-3">Tier</th>
                          <th className="p-3">Qty</th>
                          <th className="p-3 text-right">Price Paid</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100 text-xs">
                        {attendees.map((att) => {
                          const ticketId = att.id ?? att._id ?? '';
                          return (
                            <tr key={ticketId} className="hover:bg-stone-50/50 transition-colors">
                              <td className="p-3 font-mono font-bold text-stone-700 uppercase">{att.ticket_number}</td>
                              <td className="p-3">
                                <p className="font-semibold text-stone-900">{att.attendee_name}</p>
                                <p className="text-[10px] text-stone-400">{att.attendee_email}</p>
                              </td>
                              <td className="p-3">
                                <span className="bg-stone-100 px-2 py-0.5 rounded text-stone-600 font-semibold">{att.category_name}</span>
                              </td>
                              <td className="p-3 text-stone-700 font-semibold">{att.quantity}</td>
                              <td className="p-3 text-right text-stone-900 font-bold">Rs. {att.total_price}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => {
          setConfirmOpen(false);
          setEventToDeactivate(null);
        }}
        onConfirm={confirmDeleteEvent}
        title="Deactivate Event"
        message={`Are you sure you want to deactivate "${eventToDeactivate?.title}"? Sales for ticket categories under this event will be closed.`}
        confirmText="Deactivate"
        cancelText="Cancel"
        isDestructive={true}
      />
    </div>
  );
}
