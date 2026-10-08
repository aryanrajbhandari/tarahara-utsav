'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import { adminApi, ticketsApi } from '@/lib/api';
import { TicketAllocation, MultiPlatformSalesReport } from '@/types';
import EmptyState from '@/components/shared/EmptyState';
import ConfirmDialog from '@/components/shared/ConfirmDialog';

interface EventItem {
  id?: string;
  _id?: string;
  title: string;
  slug?: string;
  organizer?: string;
  ticket_categories: {
    name: string;
    price: number;
    total_quantity: number;
    available_quantity?: number;
  }[];
}

export default function AdminPlatformsPage() {
  const [activeTab, setActiveTab] = useState<'sales' | 'allocations' | 'checkin'>('sales');
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  // Allocations State
  const [allocations, setAllocations] = useState<TicketAllocation[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [allocModalOpen, setAllocModalOpen] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [selectedCategoryName, setSelectedCategoryName] = useState('');
  const [allocQuantity, setAllocQuantity] = useState<number>(100);

  // Sales Report State
  const [selectedReportEventId, setSelectedReportEventId] = useState('');
  const [salesReport, setSalesReport] = useState<MultiPlatformSalesReport | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);

  // Settle Modal State
  const [settleModalOpen, setSettleModalOpen] = useState(false);
  const [settlePlatformId, setSettlePlatformId] = useState('');
  const [settlePlatformName, setSettlePlatformName] = useState('');
  const [settleRef, setSettleRef] = useState('');

  // Door QR Check-in State
  const [checkinTicketNum, setCheckinTicketNum] = useState('');
  const [checkinLoading, setCheckinLoading] = useState(false);
  const [checkinResult, setCheckinResult] = useState<any>(null);
  const [admittingLoading, setAdmittingLoading] = useState(false);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<(() => void) | null>(null);
  const [confirmTitle, setConfirmTitle] = useState('');
  const [confirmMessage, setConfirmMessage] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [allocRes, eventRes] = await Promise.all([
        adminApi.listTicketAllocations(),
        adminApi.listEvents(),
      ]);

      const allocData = allocRes.data?.data || allocRes.data || [];
      const evData = eventRes.data?.data || eventRes.data || [];

      setAllocations(allocData);
      setEvents(evData);

      if (evData.length > 0) {
        const firstId = evData[0].id || evData[0]._id;
        setSelectedReportEventId(firstId);
        loadSalesReport(firstId);
        setSelectedEventId(firstId);
        if (evData[0].ticket_categories?.length > 0) {
          setSelectedCategoryName(evData[0].ticket_categories[0].name);
          setAllocQuantity(evData[0].ticket_categories[0].total_quantity || 100);
        }
      }
    } catch (err: any) {
      toast.error('Failed to load allocations: ' + (err.response?.data?.detail || err.message));
    } finally {
      setLoading(false);
    }
  };

  const loadSalesReport = async (eventId: string) => {
    if (!eventId) return;
    setLoadingReport(true);
    try {
      const res = await adminApi.getEventSalesByPlatform(eventId);
      setSalesReport(res.data);
    } catch (err: any) {
      toast.error('Failed to load sales report: ' + (err.response?.data?.detail || err.message));
      setSalesReport(null);
    } finally {
      setLoadingReport(false);
    }
  };

  const handleAutoSync = async () => {
    setSyncing(true);
    try {
      const res = await adminApi.autoSyncAllocations();
      toast.success(res.data?.message || 'Quotas synchronized successfully!');
      loadData();
    } catch (err: any) {
      toast.error('Failed to sync allocations: ' + (err.response?.data?.detail || err.message));
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveQuota = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEventId || !selectedCategoryName || allocQuantity <= 0) {
      return toast.error('Please fill in all allocation fields');
    }
    try {
      await adminApi.updateOrganizerQuota({
        event_id: selectedEventId,
        category_name: selectedCategoryName,
        quota_allocated: Number(allocQuantity),
      });
      toast.success('Ticket quota updated successfully');
      setAllocModalOpen(false);
      loadData();
      if (selectedEventId === selectedReportEventId) {
        loadSalesReport(selectedEventId);
      }
    } catch (err: any) {
      toast.error('Failed to update quota: ' + (err.response?.data?.detail || err.message));
    }
  };

  const handleDeleteAllocation = (allocation: TicketAllocation) => {
    const allocId = allocation.id || allocation._id;
    if (allocation.sold_quantity > 0) {
      return toast.error(`Cannot delete allocation with ${allocation.sold_quantity} tickets already sold.`);
    }
    setConfirmTitle('Delete Allocation');
    setConfirmMessage(`Are you sure you want to delete this allocation of ${allocation.allocated_quantity} tickets?`);
    setConfirmAction(() => async () => {
      try {
        await adminApi.deleteTicketAllocation(allocId!);
        toast.success('Allocation deleted');
        loadData();
        if (allocation.event_id === selectedReportEventId) {
          loadSalesReport(allocation.event_id);
        }
      } catch (err: any) {
        toast.error('Failed to delete allocation: ' + (err.response?.data?.detail || err.message));
      }
    });
    setConfirmOpen(true);
  };

  const handleSettlePayout = async () => {
    if (!selectedReportEventId || !settlePlatformId) return;
    try {
      const res = await adminApi.settlePlatformPayout(selectedReportEventId, {
        platform_id: settlePlatformId,
        settlement_reference: settleRef.trim() || undefined,
      });
      toast.success(res.data?.message || 'Payout marked as settled');
      setSettleModalOpen(false);
      setSettleRef('');
      loadSalesReport(selectedReportEventId);
    } catch (err: any) {
      toast.error('Failed to settle payout: ' + (err.response?.data?.detail || err.message));
    }
  };

  const handleVerifyTicket = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!checkinTicketNum.trim()) return toast.error('Enter a ticket serial number');
    setCheckinLoading(true);
    try {
      const res = await ticketsApi.getCheckinInfo(checkinTicketNum.trim());
      setCheckinResult(res.data);
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Ticket not found or invalid');
      setCheckinResult(null);
    } finally {
      setCheckinLoading(false);
    }
  };

  const handleAdmitTicket = async () => {
    if (!checkinTicketNum.trim()) return;
    setAdmittingLoading(true);
    try {
      const res = await ticketsApi.admitCheckin(checkinTicketNum.trim());
      toast.success(res.data?.message || 'Attendee Admitted!');
      setCheckinResult((prev: any) => (prev ? { ...prev, status: 'used', used_at: res.data?.admitted_at } : null));
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to admit ticket');
    } finally {
      setAdmittingLoading(false);
    }
  };

  const currentSelectedEvent = events.find((e) => (e.id || e._id) === selectedEventId);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 tracking-tight flex items-center gap-2">
            <span>🎟️</span> Ticket Allocations & Organizer Settlements
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Tarahara Utsav authorized ticket distribution — track received event quotas, monitor ticket sales, and settle payouts with event organizers.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'allocations' && (
            <div className="flex items-center gap-2">
              <button
                onClick={handleAutoSync}
                disabled={syncing}
                className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-sm font-semibold transition-all shadow-sm disabled:opacity-50 flex items-center gap-1.5"
              >
                <span>⚡</span> {syncing ? 'Syncing...' : 'Auto-Input Quotas from Events'}
              </button>
              <button
                onClick={() => setAllocModalOpen(true)}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-sm font-semibold transition-all shadow-sm"
              >
                + Update Category Quota
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center border-b border-stone-200 gap-2">
        <button
          onClick={() => setActiveTab('sales')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-all ${
            activeTab === 'sales'
              ? 'border-amber-500 text-amber-600'
              : 'border-transparent text-stone-600 hover:text-stone-900'
          }`}
        >
          📊 Organizer Settlements & Sales
        </button>
        <button
          onClick={() => setActiveTab('allocations')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-all ${
            activeTab === 'allocations'
              ? 'border-amber-500 text-amber-600'
              : 'border-transparent text-stone-600 hover:text-stone-900'
          }`}
        >
          🎟 Quota Allocations ({allocations.length})
        </button>
        <button
          onClick={() => setActiveTab('checkin')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-all ${
            activeTab === 'checkin'
              ? 'border-amber-500 text-amber-600'
              : 'border-transparent text-stone-600 hover:text-stone-900'
          }`}
        >
          📱 Gate QR Scanner
        </button>
      </div>

      {/* TAB 1: SALES & SETTLEMENTS */}
      {activeTab === 'sales' && (
        <div className="space-y-6">
          {/* Event Picker */}
          <div className="bg-white p-4 rounded-2xl border border-stone-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-semibold text-stone-700">Select Event:</span>
              <select
                value={selectedReportEventId}
                onChange={(e) => {
                  setSelectedReportEventId(e.target.value);
                  loadSalesReport(e.target.value);
                }}
                className="px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-sm font-medium text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
              >
                {events.map((ev) => {
                  const evId = ev.id || ev._id;
                  return (
                    <option key={evId} value={evId}>
                      {ev.title} {ev.organizer ? `(${ev.organizer})` : ''}
                    </option>
                  );
                })}
              </select>

              {salesReport?.organizer_name && (
                <span className="text-xs bg-amber-50 text-amber-800 border border-amber-200/60 px-3 py-1 rounded-full font-medium">
                  Host Organizer: <strong className="font-semibold">{salesReport.organizer_name}</strong>
                </span>
              )}
            </div>

            <button
              onClick={() => loadSalesReport(selectedReportEventId)}
              disabled={loadingReport}
              className="text-xs text-stone-500 hover:text-stone-800 flex items-center gap-1.5"
            >
              🔄 Refresh Report
            </button>
          </div>

          {loadingReport ? (
            <div className="p-12 text-center text-stone-400 animate-pulse">Loading settlement report...</div>
          ) : !salesReport ? (
            <div className="bg-white rounded-2xl border border-stone-200 p-8">
              <EmptyState
                icon="📊"
                title="No Sales Data Found"
                description="Select an event with active ticket allocations to inspect the organizer settlement."
              />
            </div>
          ) : (
            <div className="space-y-6">
              {/* Top KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">Total Quota Allocated</p>
                  <p className="text-3xl font-extrabold text-stone-900 mt-2">
                    {salesReport.total_capacity.toLocaleString()}
                  </p>
                  <p className="text-xs text-stone-500 mt-1">Across all categories on Tarahara Utsav</p>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">Tickets Sold</p>
                  <p className="text-3xl font-extrabold text-emerald-600 mt-2">
                    {salesReport.total_sold.toLocaleString()}
                  </p>
                  <p className="text-xs text-stone-500 mt-1">
                    Remaining Quota: {salesReport.total_remaining.toLocaleString()}
                  </p>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">Gross Sales Collected</p>
                  <p className="text-3xl font-extrabold text-stone-900 mt-2">
                    NPR {salesReport.total_gross_revenue.toLocaleString()}
                  </p>
                  <p className="text-xs text-amber-600 mt-1">
                    Platform Commission: NPR {salesReport.total_platform_commission.toLocaleString()}
                  </p>
                </div>

                <div className="bg-gradient-to-br from-amber-500 to-amber-600 text-white p-5 rounded-2xl shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-wider text-amber-100">Net Organizer Remittance</p>
                  <p className="text-3xl font-extrabold mt-2">
                    NPR {salesReport.net_organizer_payout.toLocaleString()}
                  </p>
                  <p className="text-xs text-amber-100 mt-1">Payable to organizer after platform fee</p>
                </div>
              </div>

              {/* Category Quota Breakdown */}
              <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
                <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between">
                  <h2 className="text-base font-bold text-stone-900">Category Sales & Quotas</h2>
                  <span className="text-xs text-stone-500">
                    Host: {salesReport.organizer_name || 'Event Organizer'}
                  </span>
                </div>

                <div className="divide-y divide-stone-100">
                  {salesReport.categories.map((cat) => {
                    const pct = cat.total_capacity > 0
                      ? Math.min(100, Math.round((cat.sold_quantity / cat.total_capacity) * 100))
                      : 0;
                    return (
                      <div key={cat.category_name} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-stone-50">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-stone-900 text-base">{cat.category_name}</span>
                            <span className="text-xs font-medium text-stone-500 bg-stone-100 px-2 py-0.5 rounded">
                              NPR {cat.unit_price} / ticket
                            </span>
                          </div>
                          <p className="text-xs text-stone-500 mt-1">
                            Allocated Quota: <strong className="text-stone-700">{cat.total_capacity}</strong> | Sold: <strong className="text-emerald-600">{cat.sold_quantity}</strong> | Remaining: <strong className="text-stone-700">{cat.remaining_quantity}</strong>
                          </p>
                        </div>
                        <div className="w-full sm:w-48 space-y-1">
                          <div className="flex justify-between text-xs text-stone-500">
                            <span>Sold out</span>
                            <span className="font-semibold text-stone-800">{pct}%</span>
                          </div>
                          <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
                            <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Settlement Payout Action */}
              <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-stone-900">Organizer Payout Settlement</h3>
                  <p className="text-xs text-stone-500 mt-1">
                    Record bank transfer or settlement reference for remitting net ticket earnings to {salesReport.organizer_name || 'the event organizer'}.
                  </p>
                </div>
                <button
                  onClick={() => {
                    if (salesReport.platforms.length > 0) {
                      setSettlePlatformId(salesReport.platforms[0].platform_id);
                      setSettlePlatformName(salesReport.organizer_name || 'Event Organizer');
                      setSettleModalOpen(true);
                    }
                  }}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold transition-all shadow-sm shrink-0"
                >
                  Mark Organizer Payout as Settled
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: TICKET QUOTA ALLOCATIONS */}
      {activeTab === 'allocations' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-stone-900">Received Ticket Quotas</h2>
                <p className="text-xs text-stone-500">
                  Allocations granted to Tarahara Utsav by event organizers.
                </p>
              </div>
              <button
                onClick={handleAutoSync}
                disabled={syncing}
                className="px-3.5 py-1.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-semibold transition-all shadow-sm disabled:opacity-50 flex items-center gap-1.5 self-start sm:self-auto"
              >
                <span>⚡</span> {syncing ? 'Syncing...' : 'Auto-Sync All Event Quotas'}
              </button>
            </div>

            {loading ? (
              <div className="p-12 text-center text-stone-400">Loading quota allocations...</div>
            ) : allocations.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  icon="🎟"
                  title="No Quotas Configured"
                  description="Use Auto-Sync Quotas to automatically populate allocations from all active events."
                  actionLabel="Auto-Sync Quotas Now"
                  onAction={handleAutoSync}
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-stone-50 border-b border-stone-200 text-xs font-semibold text-stone-600 uppercase tracking-wider">
                    <tr>
                      <th className="px-6 py-3">Event</th>
                      <th className="px-6 py-3">Category</th>
                      <th className="px-6 py-3">Allocated Quota</th>
                      <th className="px-6 py-3">Sold on Tarahara Utsav</th>
                      <th className="px-6 py-3">Remaining</th>
                      <th className="px-6 py-3">Status</th>
                      <th className="px-6 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {allocations.map((alloc) => {
                      const ev = events.find((e) => (e.id || e._id) === alloc.event_id);
                      return (
                        <tr key={alloc.id || alloc._id} className="hover:bg-stone-50 transition-colors">
                          <td className="px-6 py-4">
                            <p className="font-bold text-stone-900">{ev ? ev.title : alloc.event_id}</p>
                            {ev?.organizer && (
                              <p className="text-xs text-stone-400">Host: {ev.organizer}</p>
                            )}
                          </td>
                          <td className="px-6 py-4 font-semibold text-stone-800">{alloc.category_name}</td>
                          <td className="px-6 py-4 font-mono font-bold text-stone-900">{alloc.allocated_quantity}</td>
                          <td className="px-6 py-4 font-mono font-bold text-emerald-600">{alloc.sold_quantity}</td>
                          <td className="px-6 py-4 font-mono font-bold text-stone-700">{alloc.remaining_quantity}</td>
                          <td className="px-6 py-4">
                            <span
                              className={`text-xs px-2.5 py-1 rounded-full font-semibold ${
                                alloc.status === 'active'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-stone-100 text-stone-600'
                              }`}
                            >
                              {alloc.status}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <button
                              onClick={() => handleDeleteAllocation(alloc)}
                              className="text-xs text-red-600 hover:text-red-700 font-semibold"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: GATE DOOR QR SCANNER */}
      {activeTab === 'checkin' && (
        <div className="max-w-2xl mx-auto space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-4">
            <div>
              <h2 className="text-lg font-bold text-stone-900 flex items-center gap-2">
                <span>📱</span> Gate Door QR Verification
              </h2>
              <p className="text-sm text-stone-500 mt-1">
                Scan or enter an attendee's ticket serial number (e.g. SN-XXXXXX) to verify entry validity and admit them.
              </p>
            </div>

            <form onSubmit={handleVerifyTicket} className="flex gap-2">
              <input
                type="text"
                placeholder="Enter or scan ticket number (e.g. SN-ABC123)..."
                value={checkinTicketNum}
                onChange={(e) => setCheckinTicketNum(e.target.value.toUpperCase())}
                className="flex-1 px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl text-base font-mono font-semibold text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
              <button
                type="submit"
                disabled={checkinLoading}
                className="px-6 py-3 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-sm font-semibold transition-all shadow-sm disabled:opacity-50"
              >
                {checkinLoading ? 'Verifying...' : 'Verify'}
              </button>
            </form>
          </div>

          {checkinResult && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm space-y-5"
            >
              <div className="flex items-center justify-between border-b border-stone-100 pb-4">
                <div>
                  <span className="text-xs font-mono text-stone-400">TICKET NUMBER</span>
                  <p className="text-xl font-bold font-mono text-stone-900">{checkinResult.ticket_number}</p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                    checkinResult.status === 'active'
                      ? 'bg-emerald-100 text-emerald-700'
                      : checkinResult.status === 'used'
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-red-100 text-red-700'
                  }`}
                >
                  {checkinResult.status}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-xs text-stone-400 uppercase font-semibold">Attendee</span>
                  <p className="font-semibold text-stone-800">{checkinResult.attendee_name}</p>
                  <p className="text-xs text-stone-500">{checkinResult.attendee_email}</p>
                </div>
                <div>
                  <span className="text-xs text-stone-400 uppercase font-semibold">Event</span>
                  <p className="font-semibold text-stone-800">{checkinResult.event_title}</p>
                  <p className="text-xs text-stone-500">{checkinResult.venue}</p>
                </div>
                <div>
                  <span className="text-xs text-stone-400 uppercase font-semibold">Category & Quantity</span>
                  <p className="font-semibold text-stone-800">
                    {checkinResult.category_name} &bull; {checkinResult.quantity} Pass{checkinResult.quantity > 1 ? 'es' : ''}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-stone-400 uppercase font-semibold">Distribution Platform</span>
                  <p className="font-semibold text-stone-800">{checkinResult.platform_name || 'Tarahara Utsav'}</p>
                </div>
              </div>

              {checkinResult.status === 'used' && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs">
                  ⚠️ This ticket has already been used and admitted at{' '}
                  <span className="font-semibold">{checkinResult.used_at ? new Date(checkinResult.used_at).toLocaleTimeString() : 'earlier'}</span>.
                </div>
              )}

              {checkinResult.status === 'active' && (
                <button
                  type="button"
                  onClick={handleAdmitTicket}
                  disabled={admittingLoading}
                  className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold tracking-wide transition-all shadow-md hover:shadow-lg disabled:opacity-50"
                >
                  {admittingLoading ? 'Admitting...' : '✓ Admit Attendee Now'}
                </button>
              )}
            </motion.div>
          )}
        </div>
      )}

      {/* MODAL: Update Category Quota */}
      {allocModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 border border-stone-200 shadow-2xl">
            <h3 className="text-xl font-bold text-stone-900">Update Ticket Quota</h3>
            <p className="text-xs text-stone-500">
              Set the number of tickets allocated to Tarahara Utsav by the organizer.
            </p>
            <form onSubmit={handleSaveQuota} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-stone-700 block mb-1">Target Event</label>
                <select
                  value={selectedEventId}
                  onChange={(e) => {
                    setSelectedEventId(e.target.value);
                    const ev = events.find((x) => (x.id || x._id) === e.target.value);
                    if (ev && ev.ticket_categories?.length > 0) {
                      setSelectedCategoryName(ev.ticket_categories[0].name);
                      setAllocQuantity(ev.ticket_categories[0].total_quantity || 100);
                    }
                  }}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                >
                  {events.map((ev) => {
                    const evId = ev.id || ev._id;
                    return (
                      <option key={evId} value={evId}>
                        {ev.title} {ev.organizer ? `(${ev.organizer})` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-700 block mb-1">Ticket Category</label>
                <select
                  value={selectedCategoryName}
                  onChange={(e) => {
                    setSelectedCategoryName(e.target.value);
                    const cat = currentSelectedEvent?.ticket_categories?.find((c) => c.name === e.target.value);
                    if (cat) {
                      setAllocQuantity(cat.total_quantity);
                    }
                  }}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                >
                  {currentSelectedEvent?.ticket_categories?.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name} (Current: {c.total_quantity})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-700 block mb-1">Allocated Quota Quantity</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={allocQuantity}
                  onChange={(e) => setAllocQuantity(parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setAllocModalOpen(false)}
                  className="px-4 py-2 border border-stone-200 text-stone-600 rounded-xl text-sm font-semibold hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-sm font-semibold shadow-sm"
                >
                  Save Quota
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Settle Payout */}
      {settleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 border border-stone-200 shadow-2xl">
            <h3 className="text-xl font-bold text-stone-900">Settle Organizer Remittance</h3>
            <p className="text-xs text-stone-500">
              Record payment settlement for net ticket proceeds to {settlePlatformName}.
            </p>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-stone-700 block mb-1">
                  Settlement Reference (Bank Transfer / Cheque / Vouch)
                </label>
                <input
                  type="text"
                  placeholder="e.g. NBL-TXN-20261008-01"
                  value={settleRef}
                  onChange={(e) => setSettleRef(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                Net remittance amount:{' '}
                <strong className="text-amber-900">
                  NPR {salesReport?.net_organizer_payout.toLocaleString() || '0'}
                </strong>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-100">
              <button
                type="button"
                onClick={() => setSettleModalOpen(false)}
                className="px-4 py-2 border border-stone-200 text-stone-600 rounded-xl text-sm font-semibold hover:bg-stone-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSettlePayout}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold transition-all shadow-sm"
              >
                Confirm Settlement
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Dialog */}
      <ConfirmDialog
        isOpen={confirmOpen}
        title={confirmTitle}
        message={confirmMessage}
        onConfirm={() => {
          if (confirmAction) confirmAction();
          setConfirmOpen(false);
        }}
        onClose={() => setConfirmOpen(false)}
      />
    </div>
  );
}
