'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { adminApi, eventsApi } from '@/lib/api';

interface GateStaff {
  id?: string;
  _id?: string;
  staff_id: string;
  name: string;
  access_code: string;
  event_id?: string;
  event_title?: string;
  is_active: boolean;
  total_scanned: number;
  last_scanned_at?: string;
  created_at: string;
}

interface EventOption {
  id?: string;
  _id?: string;
  title: string;
}

export default function AdminGateStaffPage() {
  const [staffList, setStaffList] = useState<GateStaff[]>([]);
  const [events, setEvents] = useState<EventOption[]>([]);
  const [loading, setLoading] = useState(true);

  // Create Staff Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [customId, setCustomId] = useState('');
  const [selectedEventId, setSelectedEventId] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchStaff();
    fetchEvents();
  }, []);

  async function fetchStaff() {
    setLoading(true);
    try {
      const res = await adminApi.listGateStaff();
      setStaffList(res.data.data ?? []);
    } catch {
      toast.error('Failed to load gate staff list');
    } finally {
      setLoading(false);
    }
  }

  async function fetchEvents() {
    try {
      const res = await eventsApi.list();
      setEvents(res.data.data ?? res.data ?? []);
    } catch {
      // ignore
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return toast.error('Please provide a staff/usher name');

    setCreating(true);
    try {
      const payload = {
        name: name.trim(),
        access_code: accessCode.trim() || undefined,
        staff_id: customId.trim() || undefined,
        event_id: selectedEventId || undefined,
      };
      const res = await adminApi.createGateStaff(payload);
      toast.success(`Staff ID ${res.data.staff_id} created successfully!`);
      setModalOpen(false);
      setName('');
      setAccessCode('');
      setCustomId('');
      setSelectedEventId('');
      fetchStaff();
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      toast.error(typeof detail === 'string' ? detail : 'Failed to create gate staff ID');
    } finally {
      setCreating(false);
    }
  }

  async function handleToggle(staffId: string) {
    try {
      const res = await adminApi.toggleGateStaff(staffId);
      toast.success(res.data.message);
      setStaffList((prev) =>
        prev.map((s) => (s.staff_id === staffId ? { ...s, is_active: res.data.is_active } : s))
      );
    } catch {
      toast.error('Could not update staff status');
    }
  }

  async function handleDelete(staffId: string) {
    if (!window.confirm(`Are you sure you want to delete Staff ID ${staffId}?`)) return;
    try {
      await adminApi.deleteGateStaff(staffId);
      toast.success('Staff ID deleted');
      setStaffList((prev) => prev.filter((s) => s.staff_id !== staffId));
    } catch {
      toast.error('Failed to delete staff member');
    }
  }

  function copyCredentials(staff: GateStaff) {
    const text = `Event Gate Scanner Credentials:\nStaff ID: ${staff.staff_id}\nAccess PIN: ${staff.access_code}\nScanner URL: ${window.location.origin}/scan`;
    navigator.clipboard.writeText(text);
    toast.success(`Credentials copied for ${staff.name}! Share with usher.`);
  }

  return (
    <div className="p-6 sm:p-8 space-y-8 bg-[#FAF8F5] min-h-screen">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E6E1D8] pb-6">
        <div>
          <span className="text-[10px] uppercase tracking-[0.25em] font-semibold text-[#A07840] block mb-1">
            Access Security & Verification
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl font-light text-[#181716]">
            Gate Staff & Scanner IDs
          </h1>
          <p className="text-xs text-stone-500 font-light mt-1">
            Generate and manage authorized Staff IDs. Only staff with these IDs can scan and auto-admit tickets.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/scan"
            target="_blank"
            className="px-4 py-2.5 bg-stone-900 text-amber-400 hover:bg-black font-medium text-xs rounded-[2px] transition-all flex items-center gap-1.5 shadow-sm"
          >
            <span>📷 Open Live Gate Scanner</span>
          </Link>
          <button
            onClick={() => setModalOpen(true)}
            className="px-4 py-2.5 bg-[#8A1F2D] text-white hover:bg-[#6D1823] font-medium text-xs rounded-[2px] transition-all shadow-sm"
          >
            + Generate New Staff ID
          </button>
        </div>
      </div>

      {/* Staff ID Cards / Table */}
      {loading ? (
        <div className="py-20 text-center">
          <div className="w-8 h-8 border-3 border-[#8A1F2D] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs text-stone-500 font-light">Loading gate staff credentials…</p>
        </div>
      ) : staffList.length === 0 ? (
        <div className="bg-white border border-[#E6E1D8] p-12 text-center rounded-[2px]">
          <span className="text-3xl block mb-2">📱</span>
          <h3 className="font-serif text-lg text-[#181716] font-medium">No Gate Staff IDs Created Yet</h3>
          <p className="text-xs text-stone-500 max-w-sm mx-auto mt-1 mb-6 font-light">
            Generate staff credentials for your door ushers so they can log into the website scanner and auto-admit attendees.
          </p>
          <button
            onClick={() => setModalOpen(true)}
            className="btn-resort-primary py-2.5 px-6 text-xs inline-block"
          >
            Generate First Staff ID →
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {staffList.map((staff) => (
            <motion.div
              key={staff.staff_id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`bg-white border p-6 rounded-[2px] shadow-sm flex flex-col justify-between transition-all ${
                staff.is_active ? 'border-[#E6E1D8]' : 'border-stone-300 opacity-60 bg-stone-50'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div>
                    <h3 className="font-serif text-base font-medium text-[#181716] leading-snug">
                      {staff.name}
                    </h3>
                    <p className="text-[11px] text-stone-400 font-light mt-0.5">
                      {staff.event_title || 'All Events'}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
                      staff.is_active
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-stone-200 text-stone-600'
                    }`}
                  >
                    {staff.is_active ? 'Active' : 'Disabled'}
                  </span>
                </div>

                {/* Credentials Badge */}
                <div className="bg-[#FAF8F5] border border-[#E6E1D8] p-3.5 rounded-[2px] space-y-2 text-xs font-mono mb-4">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] uppercase font-sans text-stone-400 font-semibold tracking-wider">
                      Staff ID
                    </span>
                    <span className="text-[#8A1F2D] font-bold text-sm tracking-wide">
                      {staff.staff_id}
                    </span>
                  </div>
                  <div className="flex justify-between items-center pt-1.5 border-t border-[#E6E1D8]">
                    <span className="text-[10px] uppercase font-sans text-stone-400 font-semibold tracking-wider">
                      Access PIN
                    </span>
                    <span className="text-stone-800 font-bold tracking-widest text-sm">
                      {staff.access_code}
                    </span>
                  </div>
                </div>

                {/* Scan Statistics */}
                <div className="flex items-center justify-between text-xs text-stone-500 font-light mb-4 px-1">
                  <span>Passes Admitted:</span>
                  <span className="font-serif text-base font-semibold text-[#181716]">
                    {staff.total_scanned}
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-3 border-t border-[#F0ECE4] flex items-center justify-between gap-2 text-xs">
                <button
                  onClick={() => copyCredentials(staff)}
                  className="text-stone-600 hover:text-stone-900 font-medium py-1 px-2 rounded hover:bg-stone-100 transition-colors"
                  title="Copy Login Credentials"
                >
                  📋 Copy Info
                </button>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleToggle(staff.staff_id)}
                    className="text-xs text-stone-500 hover:text-stone-800 underline py-1"
                  >
                    {staff.is_active ? 'Deactivate' : 'Activate'}
                  </button>
                  <button
                    onClick={() => handleDelete(staff.staff_id)}
                    className="text-xs text-rose-500 hover:text-rose-700 py-1"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Modal: Generate New Staff ID */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white border border-[#E6E1D8] rounded-[2px] shadow-2xl max-w-md w-full p-6 sm:p-8 overflow-hidden"
            >
              <div className="flex justify-between items-start mb-6">
                <div>
                  <span className="text-[10px] uppercase tracking-[0.25em] font-semibold text-[#A07840] block mb-1">
                    Door Credentials
                  </span>
                  <h2 className="font-serif text-2xl font-light text-[#181716]">
                    Generate Staff ID
                  </h2>
                </div>
                <button
                  onClick={() => setModalOpen(false)}
                  className="text-stone-400 hover:text-stone-700 text-lg leading-none p-1"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleCreate} className="space-y-4 text-xs">
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#726D64] block mb-1.5">
                    Staff / Usher Name *
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Gate 1 Usher — Ramesh"
                    className="w-full border border-[#E6E1D8] rounded-[2px] px-3.5 py-2.5 text-xs text-[#181716] outline-none focus:border-[#C5A059] bg-[#FAF8F5]/50"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#726D64] block mb-1.5">
                    Assigned Event
                  </label>
                  <select
                    value={selectedEventId}
                    onChange={(e) => setSelectedEventId(e.target.value)}
                    className="w-full border border-[#E6E1D8] rounded-[2px] px-3.5 py-2.5 text-xs text-[#181716] outline-none focus:border-[#C5A059] bg-[#FAF8F5]/50 cursor-pointer"
                  >
                    <option value="">All Events (Universal Gate Staff)</option>
                    {events.map((ev) => (
                      <option key={ev.id || ev._id} value={ev.id || ev._id}>
                        {ev.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#726D64] block mb-1.5">
                      Custom ID (Optional)
                    </label>
                    <input
                      value={customId}
                      onChange={(e) => setCustomId(e.target.value.toUpperCase())}
                      placeholder="Auto-generated"
                      className="w-full border border-[#E6E1D8] rounded-[2px] px-3.5 py-2.5 text-xs font-mono uppercase text-[#181716] outline-none focus:border-[#C5A059] bg-[#FAF8F5]/50"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#726D64] block mb-1.5">
                      Access PIN (Optional)
                    </label>
                    <input
                      value={accessCode}
                      onChange={(e) => setAccessCode(e.target.value)}
                      placeholder="4-digit PIN (Auto)"
                      maxLength={10}
                      className="w-full border border-[#E6E1D8] rounded-[2px] px-3.5 py-2.5 text-xs font-mono text-[#181716] outline-none focus:border-[#C5A059] bg-[#FAF8F5]/50"
                    />
                  </div>
                </div>

                <p className="text-[11px] text-stone-400 font-light pt-1">
                  The usher opens <span className="font-mono text-stone-600">/scan</span> on their mobile browser and logs in with this Staff ID and PIN.
                </p>

                <div className="pt-4 flex items-center justify-end gap-3 border-t border-[#F0ECE4] mt-6">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2.5 border border-[#E6E1D8] text-stone-600 text-xs rounded-[2px] hover:bg-stone-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creating}
                    className="btn-resort-primary py-2.5 px-6 text-xs disabled:opacity-40"
                  >
                    {creating ? 'Generating…' : 'Issue Staff Credentials'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
