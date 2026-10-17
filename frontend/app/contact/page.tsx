'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { inquiriesApi } from '@/lib/api';
import { useAuthStore } from '@/lib/stores';

export default function ContactPage() {
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<'partner' | 'concierge'>('partner');

  // Form State
  const [listingType, setListingType] = useState<'party_palace' | 'event' | 'both'>('party_palace');
  const [form, setForm] = useState({
    name: user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() : '',
    email: user?.email || '',
    phone: user?.phone || '',
    business_name: '',
    city: user?.city || '',
    capacity: '300 - 800 Guests',
    message: '',
  });

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        name: prev.name || `${user.first_name || ''} ${user.last_name || ''}`.trim(),
        email: prev.email || user.email || '',
        phone: prev.phone || user.phone || '',
        city: prev.city || user.city || '',
      }));
    }
  }, [user]);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.name.trim()) return toast.error('Please enter your contact name');
    if (!form.phone.trim() || form.phone.length < 7) return toast.error('Please enter a valid mobile or WhatsApp number');
    if (!form.email.trim() || !form.email.includes('@')) return toast.error('Please enter a valid email address');
    if (!form.business_name.trim()) return toast.error('Please enter your venue or event name');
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

  return (
    <div className="pt-24 min-h-screen bg-[#FAF8F5]">
      {/* ── Editorial Header ─────────────────────────────────────────────── */}
      <div className="bg-[#0E0F12] pt-24 pb-16 sm:pb-20 px-6 sm:px-8 border-b border-white/10 relative overflow-hidden">
        <div className="max-w-4xl mx-auto text-center relative z-10">
          <span className="text-[10px] sm:text-[11px] font-semibold tracking-[0.25em] uppercase text-[#DFBF7A] mb-3 block">
            Official Concierge &amp; Business Inquiries
          </span>
          <h1 className="font-serif text-4xl sm:text-6xl font-light text-white leading-tight">
            The Concierge &amp; Partner Desk
          </h1>
          <p className="text-white/60 text-sm sm:text-base font-light mt-3 max-w-2xl mx-auto leading-relaxed">
            Connect with Krazy Nepal to host your party palace, list your cultural gathering, or arrange concierge services.
          </p>

          {/* Navigation Pill Switcher */}
          <div className="inline-flex p-1 bg-white/10 rounded-[3px] border border-white/10 mt-8 backdrop-blur-sm">
            <button
              onClick={() => setActiveTab('partner')}
              className={`px-5 py-2 text-xs uppercase tracking-wider rounded-[2px] transition-all font-medium ${
                activeTab === 'partner'
                  ? 'bg-[#DFBF7A] text-[#0E0F12] font-semibold shadow-sm'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              🏛️ List Venue or Event
            </button>
            <button
              onClick={() => setActiveTab('concierge')}
              className={`px-5 py-2 text-xs uppercase tracking-wider rounded-[2px] transition-all font-medium ${
                activeTab === 'concierge'
                  ? 'bg-[#DFBF7A] text-[#0E0F12] font-semibold shadow-sm'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              📞 Direct Concierge &amp; Office
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-6 sm:px-8 py-16 sm:py-20">
        {activeTab === 'partner' ? (
          <div className="bg-white border border-[#E6E1D8] rounded-[2px] p-6 sm:p-10 shadow-sm" id="partner-inquiry">
            <div className="border-b border-[#E6E1D8] pb-6 mb-8">
              <span className="text-[10px] uppercase tracking-[0.22em] font-semibold text-[#8A1F2D] block mb-1">
                Partner Onboarding
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-light text-[#181716]">
                Host Your Venue or Organize Celebrations
              </h2>
              <p className="text-stone-500 text-xs sm:text-sm font-light mt-1.5 leading-relaxed">
                Fill in your details below. Our platform owner and concierge team will connect with you directly via WhatsApp to set up your digital profile.
              </p>
            </div>

            {submitted ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="py-12 text-center space-y-4"
              >
                <div className="w-16 h-16 bg-emerald-50 text-emerald-700 border border-emerald-200/60 rounded-full flex items-center justify-center mx-auto text-2xl">
                  ✓
                </div>
                <h3 className="font-serif text-3xl text-stone-900 font-light">
                  Listing Inquiry Received
                </h3>
                <p className="text-stone-600 text-sm max-w-md mx-auto font-light leading-relaxed">
                  Thank you, <strong>{form.name}</strong>. We have received your request to partner with Krazy Nepal for <strong>{form.business_name}</strong>.
                </p>
                <p className="text-stone-500 text-xs max-w-sm mx-auto font-light leading-relaxed">
                  Our platform concierge will review your property and message you directly on <strong>WhatsApp / phone ({form.phone})</strong> within 24 hours.
                </p>
                <div className="pt-4 flex justify-center gap-3">
                  <button
                    onClick={() => {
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
                    }}
                    className="btn-resort-outline px-6 py-2.5 text-xs uppercase tracking-wider"
                  >
                    Submit Another Inquiry
                  </button>
                  <Link href="/" className="btn-resort-primary px-6 py-2.5 text-xs uppercase tracking-wider">
                    Return to Home
                  </Link>
                </div>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Category Selector (Party Palace vs Event vs Both) */}
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.16em] font-semibold text-stone-700 mb-2">
                    What would you like to list? <span className="text-red-700">*</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <button
                      type="button"
                      onClick={() => setListingType('party_palace')}
                      className={`p-4 text-left rounded-[2px] border transition-all ${
                        listingType === 'party_palace'
                          ? 'bg-[#0E0F12] text-[#DFBF7A] border-[#0E0F12] shadow-sm'
                          : 'bg-white text-stone-700 border-[#E6E1D8] hover:border-stone-400'
                      }`}
                    >
                      <span className="text-xl block mb-1">🏛️</span>
                      <span className="text-xs font-semibold block leading-tight">Party Palace</span>
                      <span className="text-[10px] text-stone-400 font-light block mt-0.5">Banquet halls, lawns &amp; marriage venues</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setListingType('event')}
                      className={`p-4 text-left rounded-[2px] border transition-all ${
                        listingType === 'event'
                          ? 'bg-[#0E0F12] text-[#DFBF7A] border-[#0E0F12] shadow-sm'
                          : 'bg-white text-stone-700 border-[#E6E1D8] hover:border-stone-400'
                      }`}
                    >
                      <span className="text-xl block mb-1">🎟</span>
                      <span className="text-xs font-semibold block leading-tight">Public Event</span>
                      <span className="text-[10px] text-stone-400 font-light block mt-0.5">Ticketed festivals, concerts &amp; melas</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setListingType('both')}
                      className={`p-4 text-left rounded-[2px] border transition-all ${
                        listingType === 'both'
                          ? 'bg-[#0E0F12] text-[#DFBF7A] border-[#0E0F12] shadow-sm'
                          : 'bg-white text-stone-700 border-[#E6E1D8] hover:border-stone-400'
                      }`}
                    >
                      <span className="text-xl block mb-1">✨</span>
                      <span className="text-xs font-semibold block leading-tight">Both Venue &amp; Events</span>
                      <span className="text-[10px] text-stone-400 font-light block mt-0.5">Full hospitality celebration host</span>
                    </button>
                  </div>
                </div>

                {/* Property & Location */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider font-semibold text-stone-600 mb-1.5">
                      {listingType === 'event' ? 'Event / Festival Title' : 'Party Palace / Venue Name'} <span className="text-red-700">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={listingType === 'event' ? 'e.g. Tarahara Cultural Music Festival' : 'e.g. Diamond Celebration Palace & Banquet'}
                      value={form.business_name}
                      onChange={(e) => setForm({ ...form, business_name: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-stone-50 border border-[#E6E1D8] text-xs text-stone-900 rounded-[2px] focus:outline-none focus:bg-white focus:border-[#C5A059]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase tracking-wider font-semibold text-stone-600 mb-1.5">
                      City / Location <span className="text-red-700">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Tarahara, Sunsari (or Dharan / Itahari)"
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-stone-50 border border-[#E6E1D8] text-xs text-stone-900 rounded-[2px] focus:outline-none focus:bg-white focus:border-[#C5A059]"
                    />
                  </div>
                </div>

                {/* Contact Person Details */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider font-semibold text-stone-600 mb-1.5">
                      Owner / Contact Person <span className="text-red-700">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Your full name"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-stone-50 border border-[#E6E1D8] text-xs text-stone-900 rounded-[2px] focus:outline-none focus:bg-white focus:border-[#C5A059]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase tracking-wider font-semibold text-stone-600 mb-1.5">
                      WhatsApp / Mobile No. <span className="text-red-700">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="e.g. 9817302575"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-stone-50 border border-[#E6E1D8] text-xs text-stone-900 rounded-[2px] focus:outline-none focus:bg-white focus:border-[#C5A059]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase tracking-wider font-semibold text-stone-600 mb-1.5">
                      Email Address <span className="text-red-700">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="owner@example.com"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-stone-50 border border-[#E6E1D8] text-xs text-stone-900 rounded-[2px] focus:outline-none focus:bg-white focus:border-[#C5A059]"
                    />
                  </div>
                </div>

                {/* Capacity */}
                <div>
                  <label className="block text-[10px] uppercase tracking-wider font-semibold text-stone-600 mb-1.5">
                    Estimated Guest / Attendee Capacity
                  </label>
                  <select
                    value={form.capacity}
                    onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-stone-50 border border-[#E6E1D8] text-xs text-stone-900 rounded-[2px] focus:outline-none focus:bg-white focus:border-[#C5A059]"
                  >
                    <option value="Up to 300 Guests">Up to 300 Guests (Boutique Hall / Intimate Gathering)</option>
                    <option value="300 - 800 Guests">300 – 800 Guests (Standard Wedding &amp; Reception)</option>
                    <option value="800 - 1500 Guests">800 – 1,500 Guests (Grand Ballroom / Convention)</option>
                    <option value="1500+ Guests">1,500+ Guests (Major Cultural Gathering / Lawn)</option>
                  </select>
                </div>

                {/* Message */}
                <div>
                  <label className="block text-[10px] uppercase tracking-wider font-semibold text-stone-600 mb-1.5">
                    Additional Details / Hall Amenities / Requirements (Optional)
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Tell us about your hall square footage, parking capacity, catering policies, or tentative festival schedule..."
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-stone-50 border border-[#E6E1D8] text-xs text-stone-900 rounded-[2px] focus:outline-none focus:bg-white focus:border-[#C5A059]"
                  />
                </div>

                {/* Submit button */}
                <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-[#E6E1D8]">
                  <p className="text-xs text-stone-500 font-light">
                    🔒 Direct onboarding with Krazy Nepal team. Zero upfront listing fees.
                  </p>
                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-resort-primary w-full sm:w-auto px-8 py-3 text-xs uppercase tracking-widest disabled:opacity-50"
                  >
                    {loading ? 'Submitting Inquiry...' : 'Submit Partnership Inquiry →'}
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          /* Concierge & Office Channels */
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* WhatsApp Direct Line */}
              <div className="bg-white border border-[#E6E1D8] p-8 rounded-[2px] shadow-sm">
                <span className="text-[10px] uppercase tracking-[0.22em] font-semibold text-[#047857] block mb-2">
                  Immediate Assistance
                </span>
                <h3 className="font-serif text-2xl font-light text-[#181716] mb-3">WhatsApp &amp; Concierge Desk</h3>
                <p className="text-xs text-stone-500 font-light mb-5 leading-relaxed">
                  Fastest response for urgent booking inquiries, ticket queries, and platform partnerships:
                </p>
                <div className="space-y-3">
                  <a
                    href="https://wa.me/9779817302575"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-4 py-2 rounded-[2px] border border-emerald-300 transition-colors"
                  >
                    <span>💬</span> Chat on WhatsApp (+977 981-7302575)
                  </a>
                  <p className="text-xs text-stone-600 font-medium block">
                    Phone: <a href="tel:+9779817302575" className="hover:text-[#8A1F2D]">+977 981-7302575</a>
                  </p>
                </div>
              </div>

              {/* Email */}
              <div className="bg-white border border-[#E6E1D8] p-8 rounded-[2px] shadow-sm">
                <span className="text-[10px] uppercase tracking-[0.22em] font-semibold text-[#A07840] block mb-2">
                  Official Correspondence
                </span>
                <h3 className="font-serif text-2xl font-light text-[#181716] mb-3">Electronic Mail</h3>
                <p className="text-xs text-stone-500 font-light mb-5 leading-relaxed">
                  For formal corporate inquiries, sponsorship proposals, or contract onboarding:
                </p>
                <a
                  href="mailto:krazynepal9@gmail.com"
                  className="font-serif text-lg text-[#8A1F2D] hover:underline"
                >
                  krazynepal9@gmail.com
                </a>
              </div>

              {/* Physical Office */}
              <div className="bg-white border border-[#E6E1D8] p-8 rounded-[2px] shadow-sm">
                <span className="text-[10px] uppercase tracking-[0.22em] font-semibold text-[#A07840] block mb-2">
                  Reception
                </span>
                <h3 className="font-serif text-2xl font-light text-[#181716] mb-3">Estate Address</h3>
                <p className="text-xs text-stone-500 font-light leading-relaxed">
                  Krazy Nepal Platform Reception<br />
                  Tarahara, Sunsari / Thamel, Kathmandu, Nepal
                </p>
              </div>

              {/* Service Hours */}
              <div className="bg-white border border-[#E6E1D8] p-8 rounded-[2px] shadow-sm">
                <span className="text-[10px] uppercase tracking-[0.22em] font-semibold text-[#A07840] block mb-2">
                  Availability
                </span>
                <h3 className="font-serif text-2xl font-light text-[#181716] mb-3">Operating Hours</h3>
                <p className="text-xs text-stone-500 font-light leading-relaxed">
                  Sunday – Saturday: 9:00 AM – 6:00 PM (NPT)<br />
                  Digital venue reservation concierge active 24/7
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Account dashboard note */}
        <div className="mt-12 p-6 bg-white border border-[#E6E1D8] rounded-[2px] text-center text-xs text-stone-600 font-light">
          Manage and review confirmed venue reservations and digital passes anytime directly inside your{' '}
          <Link href="/account/bookings" className="text-[#8A1F2D] font-semibold hover:underline">
            Guest Account Dashboard →
          </Link>
        </div>
      </div>
    </div>
  );
}
