'use client';

import { useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { inquiriesApi } from '@/lib/api';
import type { PartnerInquiry } from '@/types';

export default function AdminInquiriesPage() {
  const [inquiries, setInquiries] = useState<PartnerInquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);

  const fetchInquiries = useCallback(async () => {
    setLoading(true);
    try {
      const res = await inquiriesApi.adminList({
        status: statusFilter !== 'all' ? statusFilter : undefined,
        listing_type: typeFilter !== 'all' ? typeFilter : undefined,
        page,
        limit: 15,
      });
      setInquiries(res.data.data ?? []);
      setTotal(res.data.total ?? 0);
      setPendingCount(res.data.pending_count ?? 0);
    } catch {
      toast.error('Failed to load partner inquiries');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, typeFilter, page]);

  useEffect(() => {
    fetchInquiries();
  }, [fetchInquiries]);

  const handleStatusChange = async (id: string, newStatus: string) => {
    try {
      await inquiriesApi.adminUpdate(id, { status: newStatus });
      toast.success(`Inquiry updated to ${newStatus}`);
      setInquiries((prev) =>
        prev.map((item) => ((item.id || item._id) === id ? { ...item, status: newStatus as any } : item))
      );
    } catch {
      toast.error('Failed to update status');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this partner inquiry?')) return;
    try {
      await inquiriesApi.adminDelete(id);
      toast.success('Inquiry deleted');
      fetchInquiries();
    } catch {
      toast.error('Failed to delete inquiry');
    }
  };

  const cleanPhone = (phone: string) => phone.replace(/[^0-9]/g, '');

  return (
    <div className="space-y-6">
      {/* ── Page Header ─────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-stone-200">
        <div>
          <span className="text-[10px] uppercase tracking-[0.2em] font-semibold text-[#A07840] block mb-1">
            Partner Ingestion &amp; Onboarding
          </span>
          <h1 className="font-serif text-3xl font-light text-stone-900">
            Partner Listing Inquiries
          </h1>
          <p className="text-xs text-stone-500 font-light mt-1">
            Inbound requests from Party Palace venues and Event organizers wishing to list on Krazy Nepal.
          </p>
        </div>

        {pendingCount > 0 && (
          <div className="px-4 py-2 bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold rounded-[2px] flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            <span>{pendingCount} Pending Inquiries Require Attention</span>
          </div>
        )}
      </div>

      {/* ── Filter Controls ──────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-4 bg-white p-4 border border-stone-200 rounded-[2px] shadow-sm">
        {/* Status Filter */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-wider text-stone-500 font-semibold">Status:</span>
          {['all', 'pending', 'contacted', 'approved', 'archived'].map((s) => (
            <button
              key={s}
              onClick={() => { setStatusFilter(s); setPage(1); }}
              className={`px-3 py-1 text-xs uppercase tracking-wider rounded-[2px] border transition-colors ${
                statusFilter === s
                  ? 'bg-stone-900 text-amber-300 border-stone-900 font-medium'
                  : 'bg-white text-stone-600 border-stone-200 hover:border-stone-400'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        {/* Type Filter */}
        <div className="flex items-center gap-2 ml-auto">
          <span className="text-[10px] uppercase tracking-wider text-stone-500 font-semibold">Listing Type:</span>
          <select
            value={typeFilter}
            onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}
            className="px-3 py-1 text-xs bg-white border border-stone-200 rounded-[2px] text-stone-700 focus:outline-none focus:border-amber-500"
          >
            <option value="all">All Types</option>
            <option value="party_palace">🏛️ Party Palace</option>
            <option value="event">🎟 Public Event</option>
            <option value="both">✨ Both (Venue &amp; Event)</option>
          </select>
        </div>
      </div>

      {/* ── Inquiries List ───────────────────────────────────────────── */}
      {loading ? (
        <div className="p-12 text-center text-stone-400 text-sm">
          Loading partner inquiries...
        </div>
      ) : inquiries.length === 0 ? (
        <div className="bg-white border border-stone-200 p-12 text-center rounded-[2px]">
          <p className="font-serif text-2xl text-stone-400 mb-2 font-light">No inquiries found</p>
          <p className="text-xs text-stone-500 font-light">
            {statusFilter !== 'all' || typeFilter !== 'all'
              ? 'Try adjusting your status or category filters.'
              : 'New partner inquiries submitted via the homepage or contact desk will appear here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {inquiries.map((inq) => {
            const inqId = inq.id || inq._id || '';
            const phoneDigits = cleanPhone(inq.phone);
            const waNumber = phoneDigits.startsWith('977') ? phoneDigits : `977${phoneDigits}`;
            const dt = new Date(inq.created_at);

            return (
              <motion.div
                key={inqId}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white border border-stone-200 rounded-[2px] p-5 shadow-sm hover:border-amber-400/50 transition-colors"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-stone-100">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[9px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-[1px] ${
                          inq.listing_type === 'party_palace'
                            ? 'bg-amber-100 text-amber-900 border border-amber-300'
                            : inq.listing_type === 'event'
                            ? 'bg-rose-100 text-rose-900 border border-rose-300'
                            : 'bg-purple-100 text-purple-900 border border-purple-300'
                        }`}
                      >
                        {inq.listing_type === 'party_palace'
                          ? '🏛️ Party Palace'
                          : inq.listing_type === 'event'
                          ? '🎟 Public Event'
                          : '✨ Venue & Event'}
                      </span>

                      <span className="text-xs text-stone-400">
                        Submitted {dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} at{' '}
                        {dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    <h3 className="font-serif text-xl font-medium text-stone-900">
                      {inq.business_name}
                      <span className="text-xs font-sans text-stone-500 font-normal ml-2">📍 {inq.city}</span>
                    </h3>
                  </div>

                  {/* Actions & Status Control */}
                  <div className="flex flex-wrap items-center gap-3">
                    {/* 1-Click WhatsApp Button */}
                    <a
                      href={`https://wa.me/${waNumber}?text=Namaste%20${encodeURIComponent(inq.name)},%20this%20is%20Krazy%20Nepal%20Platform%20team%20regarding%20your%20listing%20inquiry%20for%20${encodeURIComponent(inq.business_name)}.`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-[2px] transition-colors shadow-sm"
                    >
                      <span>💬</span> WhatsApp Follow-up
                    </a>

                    <a
                      href={`tel:${inq.phone}`}
                      className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-medium rounded-[2px] transition-colors"
                    >
                      📞 Call {inq.phone}
                    </a>

                    {/* Status Dropdown */}
                    <select
                      value={inq.status}
                      onChange={(e) => handleStatusChange(inqId, e.target.value)}
                      className={`text-xs font-semibold px-2.5 py-1.5 rounded-[2px] border ${
                        inq.status === 'pending'
                          ? 'bg-amber-50 text-amber-800 border-amber-300'
                          : inq.status === 'contacted'
                          ? 'bg-blue-50 text-blue-800 border-blue-300'
                          : inq.status === 'approved'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : 'bg-stone-100 text-stone-600 border-stone-300'
                      }`}
                    >
                      <option value="pending">● Pending</option>
                      <option value="contacted">💬 Contacted</option>
                      <option value="approved">✓ Approved</option>
                      <option value="archived">✕ Archived</option>
                    </select>

                    <button
                      onClick={() => handleDelete(inqId)}
                      className="text-stone-400 hover:text-red-600 p-1.5 text-xs transition-colors"
                      title="Delete inquiry"
                    >
                      🗑
                    </button>
                  </div>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 text-xs">
                  <div>
                    <span className="text-stone-400 block uppercase tracking-wider text-[9px] mb-0.5">Contact Person</span>
                    <span className="font-medium text-stone-800">{inq.name}</span>
                    <span className="text-stone-500 block">
                      <a href={`mailto:${inq.email}`} className="hover:underline">{inq.email}</a>
                    </span>
                  </div>

                  <div>
                    <span className="text-stone-400 block uppercase tracking-wider text-[9px] mb-0.5">Estimated Capacity</span>
                    <span className="font-medium text-stone-800">{inq.capacity || 'Not specified'}</span>
                  </div>

                  <div>
                    <span className="text-stone-400 block uppercase tracking-wider text-[9px] mb-0.5">Direct Phone</span>
                    <span className="font-medium text-stone-800">{inq.phone}</span>
                  </div>
                </div>

                {/* Message */}
                {inq.message && (
                  <div className="mt-3 p-3 bg-stone-50 border border-stone-200/60 rounded-[2px] text-xs text-stone-700 leading-relaxed font-light">
                    <strong className="font-medium text-stone-800 block text-[10px] uppercase tracking-wider mb-0.5">Owner Message / Notes:</strong>
                    {inq.message}
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {total > 15 && (
        <div className="flex justify-between items-center pt-4 border-t border-stone-200 text-xs text-stone-500">
          <span>Showing {inquiries.length} of {total} inquiries</span>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1 border border-stone-200 rounded-[2px] disabled:opacity-40"
            >
              Prev
            </button>
            <button
              disabled={page * 15 >= total}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1 border border-stone-200 rounded-[2px] disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
