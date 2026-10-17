'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { inquiriesApi } from '@/lib/api';

interface PartnerInquiryModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultListingType?: 'party_palace' | 'event' | 'both';
}

export default function PartnerInquiryModal({
  isOpen,
  onClose,
  defaultListingType = 'party_palace',
}: PartnerInquiryModalProps) {
  const [listingType, setListingType] = useState<'party_palace' | 'event' | 'both'>(defaultListingType);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    business_name: '',
    city: '',
    capacity: '300 - 800 Guests',
    message: '',
  });
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.name.trim()) return toast.error('Please enter your contact name');
    if (!form.phone.trim() || form.phone.length < 7) return toast.error('Please enter a valid mobile or WhatsApp number');
    if (!form.email.trim() || !form.email.includes('@')) return toast.error('Please enter a valid email address');
    if (!form.business_name.trim()) return toast.error('Please enter your venue or event title');
    if (!form.city.trim()) return toast.error('Please enter your city/location');

    setLoading(true);
    try {
      await inquiriesApi.submitPartner({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        listing_type: listingType,
        business_name: form.business_name.trim(),
        city: form.city.trim(),
        capacity: form.capacity,
        message: form.message.trim() || undefined,
      });
      setSubmitted(true);
      toast.success('Inquiry submitted! Our concierge team will reach out shortly.');
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || err?.message || 'Failed to submit inquiry. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const resetAndClose = () => {
    setSubmitted(false);
    setForm({
      name: '',
      email: '',
      phone: '',
      business_name: '',
      city: '',
      capacity: '300 - 800 Guests',
      message: '',
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={resetAndClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="relative w-full max-w-2xl bg-[#FAF8F5] border border-[#E6E1D8] shadow-2xl rounded-[3px] overflow-hidden z-10 my-8"
          >
            {/* Header Banner */}
            <div className="bg-[#0E0F12] text-white px-6 sm:px-8 py-6 border-b border-white/10 relative">
              <button
                onClick={resetAndClose}
                className="absolute top-5 right-5 text-white/50 hover:text-white transition-colors text-xl w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/10"
                aria-label="Close modal"
              >
                ✕
              </button>
              <span className="text-[10px] uppercase tracking-[0.25em] font-semibold text-[#DFBF7A] block mb-1">
                Partner With Krazy Nepal
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-light text-white leading-snug">
                List Your Venue or Event
              </h2>
              <p className="text-white/60 text-xs sm:text-sm font-light mt-1 max-w-lg leading-relaxed">
                Connect directly with organizers, wedding celebrants, and event-goers across Nepal.
              </p>
            </div>

            {/* Content Body */}
            <div className="p-6 sm:p-8 max-h-[75vh] overflow-y-auto">
              {submitted ? (
                <div className="py-8 text-center space-y-4">
                  <div className="w-16 h-16 bg-emerald-50 text-emerald-700 border border-emerald-200/60 rounded-full flex items-center justify-center mx-auto text-2xl">
                    ✓
                  </div>
                  <h3 className="font-serif text-2xl text-stone-900 font-light">
                    Inquiry Received
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-600 font-light max-w-md mx-auto leading-relaxed">
                    Thank you, <strong>{form.name}</strong>. Our partnership concierge team has received your request to list <strong>{form.business_name}</strong>.
                  </p>
                  <p className="text-xs text-stone-500 font-light max-w-sm mx-auto">
                    We will connect with you directly via <strong>WhatsApp / phone ({form.phone})</strong> within 24 hours to discuss onboarding, media packages, and calendar dates.
                  </p>
                  <div className="pt-4">
                    <button
                      onClick={resetAndClose}
                      className="btn-resort-primary px-8 py-2.5 text-xs"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-6">
                  {/* Category Selector (Party Palace vs Event vs Both) */}
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.16em] font-semibold text-stone-700 mb-2">
                      What would you like to list? <span className="text-red-700">*</span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setListingType('party_palace')}
                        className={`p-3.5 text-left rounded-[2px] border transition-all ${
                          listingType === 'party_palace'
                            ? 'bg-[#0E0F12] text-[#DFBF7A] border-[#0E0F12] shadow-sm'
                            : 'bg-white text-stone-700 border-[#E6E1D8] hover:border-stone-400'
                        }`}
                      >
                        <span className="text-lg block mb-1">🏛️</span>
                        <span className="text-xs font-semibold block leading-tight">Party Palace</span>
                        <span className="text-[10px] text-stone-400 font-light block mt-0.5">Banquet &amp; wedding halls</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setListingType('event')}
                        className={`p-3.5 text-left rounded-[2px] border transition-all ${
                          listingType === 'event'
                            ? 'bg-[#0E0F12] text-[#DFBF7A] border-[#0E0F12] shadow-sm'
                            : 'bg-white text-stone-700 border-[#E6E1D8] hover:border-stone-400'
                        }`}
                      >
                        <span className="text-lg block mb-1">🎟</span>
                        <span className="text-xs font-semibold block leading-tight">Public Event</span>
                        <span className="text-[10px] text-stone-400 font-light block mt-0.5">Festivals, concerts &amp; melas</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setListingType('both')}
                        className={`p-3.5 text-left rounded-[2px] border transition-all ${
                          listingType === 'both'
                            ? 'bg-[#0E0F12] text-[#DFBF7A] border-[#0E0F12] shadow-sm'
                            : 'bg-white text-stone-700 border-[#E6E1D8] hover:border-stone-400'
                        }`}
                      >
                        <span className="text-lg block mb-1">✨</span>
                        <span className="text-xs font-semibold block leading-tight">Both Venue &amp; Events</span>
                        <span className="text-[10px] text-stone-400 font-light block mt-0.5">Full hospitality organizer</span>
                      </button>
                    </div>
                  </div>

                  {/* Property & Contact Details */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] uppercase tracking-wider font-semibold text-stone-600 mb-1">
                        {listingType === 'event' ? 'Event / Festival Title' : 'Party Palace / Venue Name'} <span className="text-red-700">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder={listingType === 'event' ? 'e.g. Eastern Food & Music Gala' : 'e.g. Royal Crystal Banquet & Lawn'}
                        value={form.business_name}
                        onChange={(e) => setForm({ ...form, business_name: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-white border border-[#E6E1D8] text-xs text-stone-900 rounded-[2px] focus:outline-none focus:border-[#C5A059]"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] uppercase tracking-wider font-semibold text-stone-600 mb-1">
                        City / Location <span className="text-red-700">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Tarahara, Sunsari (or Dharan / Itahari)"
                        value={form.city}
                        onChange={(e) => setForm({ ...form, city: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-white border border-[#E6E1D8] text-xs text-stone-900 rounded-[2px] focus:outline-none focus:border-[#C5A059]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-[10px] uppercase tracking-wider font-semibold text-stone-600 mb-1">
                        Contact Person Name <span className="text-red-700">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Your full name"
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-white border border-[#E6E1D8] text-xs text-stone-900 rounded-[2px] focus:outline-none focus:border-[#C5A059]"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] uppercase tracking-wider font-semibold text-stone-600 mb-1">
                        WhatsApp / Mobile No. <span className="text-red-700">*</span>
                      </label>
                      <input
                        type="tel"
                        required
                        placeholder="e.g. 9817302575"
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-white border border-[#E6E1D8] text-xs text-stone-900 rounded-[2px] focus:outline-none focus:border-[#C5A059]"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] uppercase tracking-wider font-semibold text-stone-600 mb-1">
                        Email Address <span className="text-red-700">*</span>
                      </label>
                      <input
                        type="email"
                        required
                        placeholder="owner@example.com"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-white border border-[#E6E1D8] text-xs text-stone-900 rounded-[2px] focus:outline-none focus:border-[#C5A059]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase tracking-wider font-semibold text-stone-600 mb-1">
                      Guest Capacity / Expected Attendance
                    </label>
                    <select
                      value={form.capacity}
                      onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-white border border-[#E6E1D8] text-xs text-stone-900 rounded-[2px] focus:outline-none focus:border-[#C5A059]"
                    >
                      <option value="Up to 300 Guests">Up to 300 Guests (Boutique Gathering)</option>
                      <option value="300 - 800 Guests">300 – 800 Guests (Standard Wedding / Reception)</option>
                      <option value="800 - 1500 Guests">800 – 1,500 Guests (Large Convention / Gala)</option>
                      <option value="1500+ Guests">1,500+ Guests (Major Festival / Mega Lawn)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase tracking-wider font-semibold text-stone-600 mb-1">
                      Additional Details / Amenities / Message (Optional)
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Share details regarding your hall size, catering facilities, parking spaces, or intended celebration dates..."
                      value={form.message}
                      onChange={(e) => setForm({ ...form, message: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-white border border-[#E6E1D8] text-xs text-stone-900 rounded-[2px] focus:outline-none focus:border-[#C5A059]"
                    />
                  </div>

                  <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <p className="text-[11px] text-stone-500 font-light">
                      ✓ No registration fee &bull; Direct onboarding via Krazy Nepal concierge.
                    </p>
                    <div className="flex items-center gap-3 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={resetAndClose}
                        className="px-4 py-2.5 text-xs uppercase tracking-wider text-stone-600 hover:text-stone-900 font-medium"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={loading}
                        className="btn-resort-primary py-2.5 px-6 text-xs uppercase tracking-widest disabled:opacity-50"
                      >
                        {loading ? 'Submitting...' : 'Submit Listing Inquiry →'}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
