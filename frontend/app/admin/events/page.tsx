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
  organizer_logo?: string;
  tags: string[];
}

interface Attendee {
  id?: string;
  _id?: string;
  ticket_number: string;
  attendee_name: string;
  attendee_email: string;
  attendee_phone?: string;
  category_name: string;
  quantity: number;
  total_price: number;
  status: string;
  user_id?: string;
  used_at?: string;
  created_at?: string;
}

interface TicketInventoryTier {
  name: string;
  price: number;
  total_quantity: number;
  sold_quantity: number;
  available_quantity: number;
  revenue: number;
  description?: string;
}

interface TicketInventoryData {
  event_id: string;
  event_title: string;
  total_tickets_we_have: number;
  total_sold: number;
  total_available: number;
  total_revenue: number;
  tiers: TicketInventoryTier[];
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
  const [attendeeSearchQuery, setAttendeeSearchQuery] = useState('');

  // Ticket Inventory Modal State
  const [inventoryModalOpen, setInventoryModalOpen] = useState(false);
  const [inventoryEvent, setInventoryEvent] = useState<Event | null>(null);
  const [inventoryData, setInventoryData] = useState<TicketInventoryData | null>(null);
  const [loadingInventory, setLoadingInventory] = useState(false);
  const [savingTier, setSavingTier] = useState<string | null>(null);
  const [tierAdjustValues, setTierAdjustValues] = useState<Record<string, number>>({});
  const [tierAdjustModes, setTierAdjustModes] = useState<Record<string, 'add' | 'set'>>({});

  // Quick Add New Tier inside Inventory Modal
  const [quickTierName, setQuickTierName] = useState('');
  const [quickTierPrice, setQuickTierPrice] = useState<number>(500);
  const [quickTierQty, setQuickTierQty] = useState<number>(100);
  const [quickTierDesc, setQuickTierDesc] = useState('');
  const [addingQuickTier, setAddingQuickTier] = useState(false);

  // Form Fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Music');
  const [venue, setVenue] = useState('');
  const [organizer, setOrganizer] = useState('');
  const [organizerLogo, setOrganizerLogo] = useState('');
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
    setOrganizerLogo('');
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
    setOrganizerLogo(event.organizer_logo ?? '');
    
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
    setAttendeeSearchQuery('');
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

  const openInventoryModal = async (event: Event) => {
    const eventId = event.id ?? event._id;
    if (!eventId) return;
    setInventoryEvent(event);
    setInventoryModalOpen(true);
    setLoadingInventory(true);
    try {
      const res = await adminApi.getEventTicketInventory(eventId);
      setInventoryData(res.data);
      const initialVals: Record<string, number> = {};
      const initialModes: Record<string, 'add' | 'set'> = {};
      (res.data.tiers || []).forEach((tier: TicketInventoryTier) => {
        initialVals[tier.name] = 50; // default +50 tickets to add
        initialModes[tier.name] = 'add';
      });
      setTierAdjustValues(initialVals);
      setTierAdjustModes(initialModes);
    } catch (err: any) {
      toast.error('Failed to load ticket inventory: ' + (err.response?.data?.detail || err.message));
    } finally {
      setLoadingInventory(false);
    }
  };

  const handleUpdateTierStock = async (tier: TicketInventoryTier) => {
    if (!inventoryEvent) return;
    const eventId = inventoryEvent.id ?? inventoryEvent._id;
    if (!eventId) return;

    const mode = tierAdjustModes[tier.name] || 'add';
    const val = Number(tierAdjustValues[tier.name] ?? 0);
    if (val < 0) return toast.error('Ticket quantity cannot be negative');

    setSavingTier(tier.name);
    try {
      const payloadTier: any = { name: tier.name };
      if (mode === 'add') {
        payloadTier.add_quantity = val;
      } else {
        payloadTier.total_quantity = val;
      }
      const res = await adminApi.updateEventTicketInventory(eventId, { tiers: [payloadTier] });
      setInventoryData(res.data);
      toast.success(`Updated ticket stock for "${tier.name}"!`);
      fetchEvents();
    } catch (err: any) {
      toast.error('Failed to update ticket count: ' + (err.response?.data?.detail || err.message));
    } finally {
      setSavingTier(null);
    }
  };

  const handleCreateQuickTier = async () => {
    if (!inventoryEvent) return;
    const eventId = inventoryEvent.id ?? inventoryEvent._id;
    if (!eventId) return;

    if (!quickTierName.trim()) return toast.error('Ticket tier name is required');
    if (quickTierPrice < 0) return toast.error('Price cannot be negative');
    if (quickTierQty <= 0) return toast.error('Number of tickets must be at least 1');

    setAddingQuickTier(true);
    try {
      const res = await adminApi.updateEventTicketInventory(eventId, {
        tiers: [{
          name: quickTierName.trim(),
          price: quickTierPrice,
          total_quantity: quickTierQty,
          description: quickTierDesc.trim() || undefined,
        }]
      });
      setInventoryData(res.data);
      setQuickTierName('');
      setQuickTierPrice(500);
      setQuickTierQty(100);
      setQuickTierDesc('');
      toast.success('New ticket tier created and added to inventory!');
      fetchEvents();
    } catch (err: any) {
      toast.error('Failed to add tier: ' + (err.response?.data?.detail || err.message));
    } finally {
      setAddingQuickTier(false);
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

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, target: 'cover' | 'gallery' | 'organizer_logo') => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const file = files[0];
      const res = await adminApi.uploadImage(file, target === 'organizer_logo' ? 'organizer' : 'event');
      if (res.data && res.data.url) {
        if (target === 'cover') {
          setCoverImage(res.data.url);
        } else if (target === 'organizer_logo') {
          setOrganizerLogo(res.data.url);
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
      organizer_logo: editingEvent ? organizerLogo.trim() : (organizerLogo.trim() || undefined),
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
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Tickets In Hand</th>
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
                  const totalTickets = event.ticket_categories?.reduce((acc, cat) => acc + (cat.total_quantity || 0), 0) || 0;
                  const availTickets = event.ticket_categories?.reduce((acc, cat) => acc + (cat.available_quantity || 0), 0) || 0;
                  const soldTickets = Math.max(0, totalTickets - availTickets);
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
                      <td className="p-4 text-xs">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-stone-900">{availTickets} / {totalTickets}</span>
                            <span className="text-[10px] text-stone-400">avail</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-emerald-700 font-medium">{soldTickets} sold</span>
                            <button
                              type="button"
                              onClick={() => openInventoryModal(event)}
                              className="text-[10px] text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200/80 rounded px-1.5 py-0.5 font-semibold transition"
                            >
                              🎟️ Stock
                            </button>
                          </div>
                        </div>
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
                      <td className="p-4 pr-6 text-right space-x-2 sm:space-x-3">
                        <button onClick={() => openInventoryModal(event)} className="text-amber-700 hover:text-amber-900 text-xs font-semibold">Stock</button>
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

                  {/* Organizer / Host Logo */}
                  <div className="bg-stone-50/70 border border-stone-200 rounded-2xl p-4">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                      <div className="flex-1 space-y-2">
                        <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-500 block">
                          Organizer / Host Logo (Displayed under Organizing Host)
                        </label>
                        <input
                          type="url"
                          value={organizerLogo}
                          onChange={(e) => setOrganizerLogo(e.target.value)}
                          placeholder="Paste organizer logo URL or upload file..."
                          className="w-full bg-white border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition"
                        />
                        <div className="flex items-center gap-2 flex-wrap">
                          <label className="cursor-pointer border border-stone-200 text-xs font-semibold py-1.5 px-3.5 rounded-xl hover:bg-stone-100 transition inline-flex items-center gap-1.5 text-stone-700 bg-white">
                            <span>🏷️</span> Upload Organizer Logo
                            <input type="file" accept="image/*" onChange={(e) => handleFileUpload(e, "organizer_logo")} className="hidden" />
                          </label>
                          {organizerLogo && (
                            <button
                              type="button"
                              onClick={() => setOrganizerLogo("")}
                              className="text-xs font-medium text-red-600 hover:text-red-700 px-2.5 py-1.5 rounded-xl border border-red-200 bg-white hover:bg-red-50 transition"
                            >
                              Remove Logo
                            </button>
                          )}
                          {uploading && <span className="text-stone-400 text-xs animate-pulse">Uploading...</span>}
                        </div>
                      </div>
                      <div className="w-20 h-20 shrink-0 rounded-xl border border-stone-200 bg-white flex items-center justify-center overflow-hidden p-1.5">
                        {organizerLogo ? (
                          <img src={organizerLogo} alt="Organizer Logo Preview" className="w-full h-full object-contain" />
                        ) : (
                          <span className="text-stone-300 text-[10px] text-center leading-tight">No Host Logo</span>
                        )}
                      </div>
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
              className="bg-white border border-stone-200 rounded-3xl w-full max-w-4xl overflow-hidden shadow-2xl relative z-10 max-h-[85vh] flex flex-col"
            >
              {/* Modal Header */}
              <div className="px-6 py-5 border-b border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-stone-50/50">
                <div>
                  <h3 className="font-serif text-lg text-stone-900">Event Attendees & Gate Door List</h3>
                  <p className="text-stone-400 text-xs mt-0.5">
                    Ticket holders for: <span className="font-semibold text-stone-700">{selectedEventTitle}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {attendees.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const headers = ['Ticket Number', 'Attendee Name', 'Email', 'Phone', 'Tier', 'Quantity', 'Total Price', 'Status', 'Account Type', 'Used At'];
                        const rows = attendees.map((a) => [
                          `"${a.ticket_number || ''}"`,
                          `"${(a.attendee_name || '').replace(/"/g, '""')}"`,
                          `"${a.attendee_email || ''}"`,
                          `"${a.attendee_phone || ''}"`,
                          `"${a.category_name || ''}"`,
                          a.quantity || 1,
                          a.total_price || 0,
                          `"${a.status || ''}"`,
                          a.user_id === 'guest' || !a.user_id ? '"Guest"' : '"Registered User"',
                          `"${a.used_at ? new Date(a.used_at).toLocaleString() : ''}"`,
                        ]);
                        const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
                        const encodedUri = encodeURI(csvContent);
                        const link = document.createElement('a');
                        link.setAttribute('href', encodedUri);
                        link.setAttribute('download', `attendees-${selectedEventTitle.replace(/[^a-zA-Z0-9]/g, '_')}.csv`);
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                        toast.success('Attendee list downloaded as CSV');
                      }}
                      className="border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 font-medium text-xs px-3 py-1.5 rounded-xl transition flex items-center gap-1.5 shadow-sm"
                    >
                      <span>📥</span> Export CSV
                    </button>
                  )}
                  <button onClick={() => setAttendeesModalOpen(false)} className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 hover:bg-stone-200 transition-colors text-xs">✕</button>
                </div>
              </div>

              {/* Stats & Search Bar */}
              {attendees.length > 0 && (
                <div className="px-6 py-3.5 bg-stone-50/30 border-b border-stone-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex items-center gap-4 text-xs">
                    <span className="text-stone-500">
                      Total Sold: <strong className="text-stone-800">{attendees.reduce((acc, a) => acc + (a.quantity || 1), 0)} tickets</strong>
                    </span>
                    <span className="text-stone-300">|</span>
                    <span className="text-emerald-700">
                      Admitted at Gate: <strong className="font-semibold">{attendees.filter((a) => a.status === 'used').length}</strong>
                    </span>
                    <span className="text-stone-300">|</span>
                    <span className="text-stone-500">
                      Revenue: <strong className="text-stone-800">Rs. {attendees.reduce((acc, a) => acc + (a.total_price || 0), 0).toLocaleString()}</strong>
                    </span>
                  </div>

                  <div className="w-full md:w-64">
                    <input
                      type="text"
                      value={attendeeSearchQuery}
                      onChange={(e) => setAttendeeSearchQuery(e.target.value)}
                      placeholder="Search name, phone, ticket #..."
                      className="w-full bg-white border border-stone-200 rounded-xl px-3 py-1.5 text-xs outline-none focus:border-amber-400 transition"
                    />
                  </div>
                </div>
              )}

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
                          <th className="p-3">Type</th>
                          <th className="p-3">Tier & Qty</th>
                          <th className="p-3">Gate Status</th>
                          <th className="p-3 text-right">Price</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100 text-xs">
                        {attendees
                          .filter((att) => {
                            if (!attendeeSearchQuery.trim()) return true;
                            const q = attendeeSearchQuery.toLowerCase();
                            return (
                              att.attendee_name?.toLowerCase().includes(q) ||
                              att.attendee_email?.toLowerCase().includes(q) ||
                              att.attendee_phone?.toLowerCase().includes(q) ||
                              att.ticket_number?.toLowerCase().includes(q) ||
                              att.category_name?.toLowerCase().includes(q) ||
                              att.status?.toLowerCase().includes(q)
                            );
                          })
                          .map((att) => {
                            const ticketId = att.id ?? att._id ?? att.ticket_number;
                            const isGuest = att.user_id === 'guest' || !att.user_id;
                            const isUsed = att.status === 'used';
                            const isConfirmed = att.status === 'confirmed';
                            const isPending = att.status === 'pending_payment';

                            return (
                              <tr key={ticketId} className="hover:bg-stone-50/50 transition-colors">
                                <td className="p-3 font-mono font-bold text-stone-700">
                                  <a
                                    href={`/tickets/pass/${att.ticket_number}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-amber-600 hover:text-amber-700 hover:underline uppercase inline-flex items-center gap-1"
                                    title="View & Print Digital Pass"
                                  >
                                    {att.ticket_number}
                                    <span className="text-[10px]">↗</span>
                                  </a>
                                </td>
                                <td className="p-3">
                                  <p className="font-semibold text-stone-900">{att.attendee_name}</p>
                                  <p className="text-[10px] text-stone-400">{att.attendee_email}</p>
                                  {att.attendee_phone && (
                                    <p className="text-[10px] text-stone-500 font-mono flex items-center gap-1 mt-0.5">
                                      <span>📞</span> {att.attendee_phone}
                                    </p>
                                  )}
                                </td>
                                <td className="p-3">
                                  {isGuest ? (
                                    <span className="bg-amber-50 text-amber-700 border border-amber-200/60 px-2 py-0.5 rounded text-[10px] font-semibold">
                                      Guest
                                    </span>
                                  ) : (
                                    <span className="bg-stone-100 text-stone-600 px-2 py-0.5 rounded text-[10px] font-semibold">
                                      Member
                                    </span>
                                  )}
                                </td>
                                <td className="p-3">
                                  <span className="font-semibold text-stone-800">{att.category_name}</span>
                                  <span className="text-stone-500 text-[11px] block font-light">Qty: {att.quantity}</span>
                                </td>
                                <td className="p-3">
                                  {isUsed ? (
                                    <div>
                                      <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded text-[10px] font-bold inline-flex items-center gap-1">
                                        ✓ Admitted
                                      </span>
                                      {att.used_at && (
                                        <p className="text-[10px] text-stone-400 mt-0.5 font-light">
                                          {new Date(att.used_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </p>
                                      )}
                                    </div>
                                  ) : isConfirmed ? (
                                    <span className="bg-sky-50 text-sky-700 border border-sky-200 px-2 py-0.5 rounded text-[10px] font-semibold">
                                      Ready / Valid
                                    </span>
                                  ) : isPending ? (
                                    <span className="bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded text-[10px] font-semibold">
                                      Payment Pending
                                    </span>
                                  ) : (
                                    <span className="bg-stone-100 text-stone-500 px-2 py-0.5 rounded text-[10px] font-semibold uppercase">
                                      {att.status}
                                    </span>
                                  )}
                                </td>
                                <td className="p-3 text-right text-stone-900 font-bold">
                                  Rs. {att.total_price.toLocaleString()}
                                </td>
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

      {/* Ticket Inventory & Stock Manager Modal */}
      <AnimatePresence>
        {inventoryModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setInventoryModalOpen(false)}
              className="fixed inset-0 bg-stone-950/40 backdrop-blur-sm"
            />

            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="bg-white border border-stone-200 rounded-3xl w-full max-w-4xl overflow-hidden shadow-2xl relative z-10 max-h-[90vh] flex flex-col"
            >
              {/* Modal Header */}
              <div className="p-6 border-b border-stone-100 flex items-start justify-between bg-stone-50/50">
                <div>
                  <span className="text-[10px] uppercase tracking-widest font-bold text-amber-600 block mb-1">
                    Manual Ticket Inventory Manager
                  </span>
                  <h3 className="font-serif text-2xl font-light text-stone-900">
                    {inventoryData?.event_title || inventoryEvent?.title || 'Event Ticket Inventory'}
                  </h3>
                  <p className="text-stone-500 text-xs mt-1">
                    Enter the tickets received from the organizer or your exclusive quota. Inventory is directly tracked against these numbers.
                  </p>
                </div>
                <button
                  onClick={() => setInventoryModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 flex items-center justify-center text-stone-600 font-bold text-sm transition"
                >
                  ✕
                </button>
              </div>

              {/* Modal Content */}
              <div className="p-6 overflow-y-auto space-y-6 flex-1">
                {loadingInventory ? (
                  <div className="py-16 text-center space-y-3">
                    <div className="w-8 h-8 border-3 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-xs text-stone-400">Loading live ticket inventory…</p>
                  </div>
                ) : (
                  <>
                    {/* Top Stat Summary Cards */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="bg-stone-50 border border-stone-200/80 rounded-2xl p-4">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block mb-1">
                          Tickets In Hand
                        </span>
                        <p className="font-serif text-2xl font-semibold text-stone-900">
                          {inventoryData?.total_tickets_we_have || 0}
                        </p>
                        <p className="text-[10px] text-stone-500 mt-0.5">Total stock entered</p>
                      </div>

                      <div className="bg-emerald-50/60 border border-emerald-200/80 rounded-2xl p-4">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block mb-1">
                          Available To Sell
                        </span>
                        <p className="font-serif text-2xl font-semibold text-emerald-800">
                          {inventoryData?.total_available || 0}
                        </p>
                        <p className="text-[10px] text-emerald-600 mt-0.5">Remaining unsold</p>
                      </div>

                      <div className="bg-amber-50/60 border border-amber-200/80 rounded-2xl p-4">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 block mb-1">
                          Tickets Sold
                        </span>
                        <p className="font-serif text-2xl font-semibold text-amber-800">
                          {inventoryData?.total_sold || 0}
                        </p>
                        <p className="text-[10px] text-amber-600 mt-0.5">Confirmed / pending</p>
                      </div>

                      <div className="bg-stone-900 text-white border border-stone-800 rounded-2xl p-4">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block mb-1">
                          Gross Revenue
                        </span>
                        <p className="font-serif text-xl sm:text-2xl font-light text-white">
                          Rs. {(inventoryData?.total_revenue || 0).toLocaleString()}
                        </p>
                        <p className="text-[10px] text-white/50 mt-0.5">Ticket sales tally</p>
                      </div>
                    </div>

                    {/* Ticket Tiers Inventory List */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-stone-700">
                          Ticket Categories &amp; Stock Levels
                        </h4>
                        <span className="text-[11px] text-stone-400">
                          {inventoryData?.tiers?.length || 0} active tier(s)
                        </span>
                      </div>

                      {inventoryData?.tiers && inventoryData.tiers.length > 0 ? (
                        <div className="space-y-3">
                          {inventoryData.tiers.map((tier) => {
                            const soldPct = Math.min(
                              100,
                              Math.round((tier.sold_quantity / (tier.total_quantity || 1)) * 100)
                            );
                            const mode = tierAdjustModes[tier.name] || 'add';
                            const inputVal = tierAdjustValues[tier.name] ?? 50;

                            return (
                              <div
                                key={tier.name}
                                className="border border-stone-200 rounded-2xl p-5 bg-white space-y-4 shadow-sm"
                              >
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <h5 className="font-serif text-lg font-medium text-stone-900">
                                        {tier.name}
                                      </h5>
                                      <span className="font-mono text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                                        Rs. {tier.price.toLocaleString()}
                                      </span>
                                    </div>
                                    {tier.description && (
                                      <p className="text-xs text-stone-400 mt-0.5">{tier.description}</p>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-6 text-xs text-stone-600 bg-stone-50 px-4 py-2 rounded-xl border border-stone-100">
                                    <div>
                                      <span className="text-[10px] text-stone-400 block font-semibold uppercase">Total Held</span>
                                      <span className="font-semibold text-stone-900">{tier.total_quantity}</span>
                                    </div>
                                    <div>
                                      <span className="text-[10px] text-stone-400 block font-semibold uppercase">Sold</span>
                                      <span className="font-semibold text-amber-700">{tier.sold_quantity}</span>
                                    </div>
                                    <div>
                                      <span className="text-[10px] text-stone-400 block font-semibold uppercase">Available</span>
                                      <span className="font-bold text-emerald-700">{tier.available_quantity}</span>
                                    </div>
                                  </div>
                                </div>

                                {/* Capacity Bar */}
                                <div>
                                  <div className="flex justify-between text-[11px] text-stone-400 mb-1">
                                    <span>Sales Progress ({soldPct}% sold)</span>
                                    <span>{tier.available_quantity} tickets remaining to sell</span>
                                  </div>
                                  <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
                                    <div
                                      className={`h-full transition-all ${
                                        soldPct >= 90 ? 'bg-red-500' : soldPct >= 50 ? 'bg-amber-500' : 'bg-emerald-500'
                                      }`}
                                      style={{ width: `${soldPct}%` }}
                                    />
                                  </div>
                                </div>

                                {/* Stock Adjust Panel */}
                                <div className="pt-3 border-t border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-stone-50/50 -mx-5 -mb-5 p-4 rounded-b-2xl">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-semibold text-stone-600">Action:</span>
                                    <div className="flex rounded-lg border border-stone-200 bg-white p-0.5 text-xs">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setTierAdjustModes((prev) => ({ ...prev, [tier.name]: 'add' }))
                                        }
                                        className={`px-3 py-1 rounded-md transition font-medium ${
                                          mode === 'add'
                                            ? 'bg-stone-900 text-white font-semibold'
                                            : 'text-stone-500 hover:text-stone-900'
                                        }`}
                                      >
                                        + Add Tickets Received
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setTierAdjustModes((prev) => ({ ...prev, [tier.name]: 'set' }))
                                        }
                                        className={`px-3 py-1 rounded-md transition font-medium ${
                                          mode === 'set'
                                            ? 'bg-stone-900 text-white font-semibold'
                                            : 'text-stone-500 hover:text-stone-900'
                                        }`}
                                      >
                                        Set Total In Hand
                                      </button>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <div className="flex items-center gap-1.5">
                                      <label className="text-xs text-stone-500">
                                        {mode === 'add' ? 'Add Qty:' : 'New Total:'}
                                      </label>
                                      <input
                                        type="number"
                                        min={mode === 'add' ? 1 : tier.sold_quantity}
                                        value={inputVal}
                                        onChange={(e) =>
                                          setTierAdjustValues((prev) => ({
                                            ...prev,
                                            [tier.name]: Number(e.target.value),
                                          }))
                                        }
                                        className="w-24 border border-stone-200 bg-white rounded-lg px-2.5 py-1 text-xs outline-none focus:border-amber-400 font-mono"
                                      />
                                    </div>

                                    <button
                                      type="button"
                                      disabled={savingTier === tier.name}
                                      onClick={() => handleUpdateTierStock(tier)}
                                      className="bg-amber-400 hover:bg-amber-500 text-stone-950 font-bold text-xs px-3.5 py-1.5 rounded-lg transition disabled:opacity-50"
                                    >
                                      {savingTier === tier.name ? 'Saving…' : 'Save Count'}
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-xs text-stone-400 italic py-4">No ticket tiers currently active for this event.</p>
                      )}
                    </div>

                    {/* Add New Tier Box */}
                    <div className="border border-dashed border-stone-300 rounded-2xl p-5 bg-stone-50/40 space-y-4">
                      <div className="flex items-center gap-2">
                        <span className="text-base">➕</span>
                        <h5 className="text-xs font-bold uppercase tracking-wider text-stone-700">
                          Add Another Ticket Tier to This Event
                        </h5>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="text-[10px] font-bold text-stone-500 block mb-1">Tier Name *</label>
                          <input
                            type="text"
                            value={quickTierName}
                            onChange={(e) => setQuickTierName(e.target.value)}
                            placeholder="e.g. VIP Front Row / Early Bird"
                            className="w-full border border-stone-200 bg-white rounded-xl px-3 py-1.5 text-xs outline-none focus:border-amber-400"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-stone-500 block mb-1">Price (Rs.) *</label>
                          <input
                            type="number"
                            min={0}
                            value={quickTierPrice}
                            onChange={(e) => setQuickTierPrice(Number(e.target.value))}
                            className="w-full border border-stone-200 bg-white rounded-xl px-3 py-1.5 text-xs outline-none focus:border-amber-400"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-stone-500 block mb-1">Total Tickets In Hand *</label>
                          <input
                            type="number"
                            min={1}
                            value={quickTierQty}
                            onChange={(e) => setQuickTierQty(Number(e.target.value))}
                            className="w-full border border-stone-200 bg-white rounded-xl px-3 py-1.5 text-xs outline-none focus:border-amber-400"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-3 items-end">
                        <div className="flex-1 w-full">
                          <label className="text-[10px] font-bold text-stone-500 block mb-1">Perks / Description (Optional)</label>
                          <input
                            type="text"
                            value={quickTierDesc}
                            onChange={(e) => setQuickTierDesc(e.target.value)}
                            placeholder="e.g. Complimentary welcome drink & front lounge access"
                            className="w-full border border-stone-200 bg-white rounded-xl px-3 py-1.5 text-xs outline-none focus:border-amber-400"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={addingQuickTier}
                          onClick={handleCreateQuickTier}
                          className="bg-stone-900 hover:bg-stone-800 text-white font-semibold text-xs px-5 py-2 rounded-xl transition whitespace-nowrap disabled:opacity-50"
                        >
                          {addingQuickTier ? 'Adding…' : '+ Add Tier to Inventory'}
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Modal Footer */}
              <div className="p-4 border-t border-stone-100 bg-stone-50 flex justify-between items-center text-xs text-stone-500">
                <span className="text-[11px]">
                  💡 <em>All tickets entered here are directly available for purchase on the customer frontend.</em>
                </span>
                <button
                  type="button"
                  onClick={() => setInventoryModalOpen(false)}
                  className="bg-stone-900 text-white font-semibold px-4 py-2 rounded-xl hover:bg-stone-800 transition text-xs"
                >
                  Close Manager
                </button>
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
