'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import { adminApi, ticketsApi } from '@/lib/api';
import { Platform, TicketAllocation, MultiPlatformSalesReport } from '@/types';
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
  const [activeTab, setActiveTab] = useState<'platforms' | 'allocations' | 'sales' | 'checkin'>('sales');
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  // Platforms State
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [platformModalOpen, setPlatformModalOpen] = useState(false);
  const [pName, setPName] = useState('');
  const [pSlug, setPSlug] = useState('');
  const [pEmail, setPEmail] = useState('');
  const [pCommRate, setPCommRate] = useState<number>(5);
  const [pDesc, setPDesc] = useState('');
  const [newApiKeyModalOpen, setNewApiKeyModalOpen] = useState(false);
  const [createdApiKey, setCreatedApiKey] = useState('');
  const [createdPlatformName, setCreatedPlatformName] = useState('');

  // Allocations State
  const [allocations, setAllocations] = useState<TicketAllocation[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [allocModalOpen, setAllocModalOpen] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [selectedCategoryName, setSelectedCategoryName] = useState('');
  const [selectedPlatformId, setSelectedPlatformId] = useState('');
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
      const [platRes, allocRes, eventRes] = await Promise.all([
        adminApi.listPlatforms(),
        adminApi.listTicketAllocations(),
        adminApi.listEvents(),
      ]);

      const platData = platRes.data?.data || platRes.data || [];
      const allocData = allocRes.data?.data || allocRes.data || [];
      const evData = eventRes.data?.data || eventRes.data || [];

      setPlatforms(platData);
      setAllocations(allocData);
      setEvents(evData);

      if (evData.length > 0) {
        const firstId = evData[0].id || evData[0]._id;
        setSelectedReportEventId(firstId);
        loadSalesReport(firstId);
        setSelectedEventId(firstId);
        if (evData[0].ticket_categories?.length > 0) {
          setSelectedCategoryName(evData[0].ticket_categories[0].name);
        }
      }
      if (platData.length > 0) {
        setSelectedPlatformId(platData[0].id || platData[0]._id);
      }
    } catch (err: any) {
      toast.error('Failed to load platforms & allocations: ' + (err.response?.data?.detail || err.message));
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

  const handleCreatePlatform = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim() || !pSlug.trim()) {
      return toast.error('Platform name and slug are required');
    }
    try {
      const res = await adminApi.createPlatform({
        name: pName.trim(),
        slug: pSlug.trim().toLowerCase(),
        contact_email: pEmail.trim() || undefined,
        commission_rate: (pCommRate || 0) / 100,
        description: pDesc.trim() || undefined,
      });

      toast.success('Selling platform registered successfully');
      setPlatformModalOpen(false);
      setCreatedApiKey(res.data?.api_key || '');
      setCreatedPlatformName(pName);
      setNewApiKeyModalOpen(true);

      setPName('');
      setPSlug('');
      setPEmail('');
      setPCommRate(5);
      setPDesc('');

      loadData();
    } catch (err: any) {
      toast.error('Failed to create platform: ' + (err.response?.data?.detail || err.message));
    }
  };

  const handleRegenerateKey = (platform: Platform) => {
    const platId = platform.id || platform._id;
    setConfirmTitle('Regenerate API Key');
    setConfirmMessage(`Are you sure you want to regenerate the API key for ${platform.name}? The existing key will be immediately revoked.`);
    setConfirmAction(() => async () => {
      try {
        const res = await adminApi.regeneratePlatformKey(platId!);
        toast.success('API key regenerated');
        setCreatedApiKey(res.data?.api_key || '');
        setCreatedPlatformName(platform.name);
        setNewApiKeyModalOpen(true);
      } catch (err: any) {
        toast.error('Failed to regenerate key: ' + (err.response?.data?.detail || err.message));
      }
    });
    setConfirmOpen(true);
  };

  const handleCreateAllocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEventId || !selectedCategoryName || !selectedPlatformId || allocQuantity <= 0) {
      return toast.error('Please fill in all allocation fields');
    }
    try {
      await adminApi.createTicketAllocation({
        event_id: selectedEventId,
        category_name: selectedCategoryName,
        platform_id: selectedPlatformId,
        allocated_quantity: Number(allocQuantity),
      });
      toast.success('Ticket allocation created successfully');
      setAllocModalOpen(false);
      loadData();
      if (selectedEventId === selectedReportEventId) {
        loadSalesReport(selectedEventId);
      }
    } catch (err: any) {
      toast.error('Failed to create allocation: ' + (err.response?.data?.detail || err.message));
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
          {activeTab === 'platforms' && (
            <button
              onClick={() => setPlatformModalOpen(true)}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-sm font-semibold transition-all shadow-sm"
            >
              + Register Channel / Platform
            </button>
          )}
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
                + Custom Allocation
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
        <button
          onClick={() => setActiveTab('platforms')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-all ${
            activeTab === 'platforms'
              ? 'border-amber-500 text-amber-600'
              : 'border-transparent text-stone-600 hover:text-stone-900'
          }`}
        >
          🏢 Selling Channels ({platforms.length})
        </button>
      </div>

      {/* TAB 1: SALES & RECONCILIATION */}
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
            <div className="p-12 text-center text-stone-400 animate-pulse">Loading multi-platform report...</div>
          ) : !salesReport ? (
            <div className="bg-white rounded-2xl border border-stone-200 p-8">
              <EmptyState
                icon="📊"
                title="No Sales Data Found"
                description="Select an event with active ticket allocations to inspect the platform sales breakdown."
              />
            </div>
          ) : (
            <div className="space-y-6">
              {/* Top KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">Total Capacity</p>
                  <p className="text-3xl font-extrabold text-stone-900 mt-2">
                    {salesReport.total_capacity.toLocaleString()}
                  </p>
                  <p className="text-xs text-stone-500 mt-1">Across all categories</p>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">Tickets Sold</p>
                  <p className="text-3xl font-extrabold text-emerald-600 mt-2">
                    {salesReport.total_sold.toLocaleString()}
                  </p>
                  <p className="text-xs text-stone-500 mt-1">
                    Remaining: {salesReport.total_remaining.toLocaleString()}
                  </p>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">Gross Sales Revenue</p>
                  <p className="text-3xl font-extrabold text-stone-900 mt-2">
                    NPR {salesReport.total_gross_revenue.toLocaleString()}
                  </p>
                  <p className="text-xs text-amber-600 mt-1">
                    Commission: NPR {salesReport.total_platform_commission.toLocaleString()}
                  </p>
                </div>

                <div className="bg-gradient-to-br from-amber-500 to-amber-600 text-white p-5 rounded-2xl shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-wider text-amber-100">Net Organizer Payout</p>
                  <p className="text-3xl font-extrabold mt-2">
                    NPR {salesReport.net_organizer_payout.toLocaleString()}
                  </p>
                  <p className="text-xs text-amber-100 mt-1">Due to organizer after commissions</p>
                </div>
              </div>

              {/* Platform Breakdown Cards */}
              <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
                <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between">
                  <h2 className="text-base font-bold text-stone-900">Platform-by-Platform Performance</h2>
                  <span className="text-xs bg-amber-50 text-amber-700 border border-amber-200 px-2.5 py-1 rounded-full font-semibold">
                    {salesReport.platforms.length} Platform{salesReport.platforms.length === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="divide-y divide-stone-100">
                  {salesReport.platforms.map((plat) => {
                    const percentSold = plat.allocated_quantity > 0
                      ? Math.min(100, Math.round((plat.sold_quantity / plat.allocated_quantity) * 100))
                      : 0;

                    return (
                      <div key={plat.platform_id} className="p-6 hover:bg-stone-50 transition-colors">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <h3 className="text-lg font-bold text-stone-900">{plat.platform_name}</h3>
                              <span className="text-xs bg-stone-100 text-stone-600 px-2 py-0.5 rounded-md font-mono">
                                {plat.platform_slug}
                              </span>
                              <span className="text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded-md font-semibold">
                                Comm: {(plat.commission_rate * 100).toFixed(1)}%
                              </span>
                            </div>
                            <p className="text-xs text-stone-500">
                              Allocated: <span className="font-semibold text-stone-700">{plat.allocated_quantity.toLocaleString()}</span> tickets | Sold: <span className="font-semibold text-emerald-600">{plat.sold_quantity.toLocaleString()}</span> | Remaining: <span className="font-semibold text-stone-700">{plat.remaining_quantity.toLocaleString()}</span>
                            </p>
                          </div>

                          {/* Progress bar */}
                          <div className="w-full lg:w-48 space-y-1">
                            <div className="flex justify-between text-xs text-stone-500">
                              <span>Quota used</span>
                              <span className="font-semibold text-stone-800">{percentSold}%</span>
                            </div>
                            <div className="w-full h-2.5 bg-stone-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                                style={{ width: `${percentSold}%` }}
                              />
                            </div>
                          </div>

                          {/* Financial figures */}
                          <div className="flex items-center gap-6 text-right">
                            <div>
                              <p className="text-xs text-stone-400">Gross Sales</p>
                              <p className="text-sm font-bold text-stone-900">
                                NPR {plat.gross_revenue.toLocaleString()}
                              </p>
                            </div>
                            <div>
                              <p className="text-xs text-stone-400">Commission</p>
                              <p className="text-sm font-semibold text-amber-600">
                                NPR {plat.commission_amount.toLocaleString()}
                              </p>
                            </div>
                            <div>
                              <p className="text-xs text-stone-400">Organizer Payout</p>
                              <p className="text-sm font-bold text-emerald-600">
                                NPR {plat.organizer_payout.toLocaleString()}
                              </p>
                            </div>

                            {plat.platform_slug !== 'organizer' && plat.sold_quantity > 0 && (
                              <button
                                onClick={() => {
                                  setSettlePlatformId(plat.platform_id);
                                  setSettlePlatformName(plat.platform_name);
                                  setSettleRef(`SETTLE-${plat.platform_slug.toUpperCase()}-${Date.now().toString().slice(-4)}`);
                                  setSettleModalOpen(true);
                                }}
                                className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg text-xs font-semibold transition-all"
                              >
                                Mark Settled
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: TICKET ALLOCATIONS */}
      {activeTab === 'allocations' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
            <div className="p-4 border-b border-stone-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-stone-900">Active Allocations by Event & Category</h2>
              <button
                onClick={() => setAllocModalOpen(true)}
                className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-semibold transition-all shadow-sm"
              >
                + Grant Allocation
              </button>
            </div>

            {allocations.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  icon="🎟"
                  title="No Allocations Granted"
                  description="Distribute ticket quotas to independent platforms such as MyPlatform, OtherPlatform, or the Organizer."
                  actionLabel="Grant Allocation"
                  onAction={() => setAllocModalOpen(true)}
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-stone-50 border-b border-stone-200 text-xs font-semibold text-stone-600 uppercase tracking-wider">
                    <tr>
                      <th className="px-6 py-3">Event & Category</th>
                      <th className="px-6 py-3">Platform</th>
                      <th className="px-6 py-3">Allocated Quota</th>
                      <th className="px-6 py-3">Sold</th>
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
                            <p className="font-bold text-stone-900">{ev?.title || 'Event'}</p>
                            <p className="text-xs text-stone-500">{alloc.category_name}</p>
                          </td>
                          <td className="px-6 py-4">
                            <span className="font-semibold text-stone-800">{alloc.platform_name}</span>
                            <span className="block text-xs font-mono text-stone-400">{alloc.platform_slug}</span>
                          </td>
                          <td className="px-6 py-4 font-mono font-bold text-stone-900">
                            {alloc.allocated_quantity.toLocaleString()}
                          </td>
                          <td className="px-6 py-4 font-mono text-emerald-600 font-bold">
                            {alloc.sold_quantity.toLocaleString()}
                          </td>
                          <td className="px-6 py-4 font-mono text-stone-700">
                            {alloc.remaining_quantity.toLocaleString()}
                          </td>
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
                            {alloc.sold_quantity === 0 && (
                              <button
                                onClick={() => handleDeleteAllocation(alloc)}
                                className="text-xs text-red-600 hover:text-red-700 font-semibold"
                              >
                                Delete
                              </button>
                            )}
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

      {/* TAB 3: PLATFORMS */}
      {activeTab === 'platforms' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
            <div className="p-4 border-b border-stone-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-stone-900">Registered Selling Platforms</h2>
              <button
                onClick={() => setPlatformModalOpen(true)}
                className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-semibold transition-all shadow-sm"
              >
                + Register Platform
              </button>
            </div>

            {platforms.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  icon="🏢"
                  title="No Platforms Registered"
                  description="Add partner ticketing platforms to enable multi-channel sales."
                  actionLabel="Register Platform"
                  onAction={() => setPlatformModalOpen(true)}
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-stone-50 border-b border-stone-200 text-xs font-semibold text-stone-600 uppercase tracking-wider">
                    <tr>
                      <th className="px-6 py-3">Platform Name</th>
                      <th className="px-6 py-3">Slug</th>
                      <th className="px-6 py-3">Commission</th>
                      <th className="px-6 py-3">Contact</th>
                      <th className="px-6 py-3">Status</th>
                      <th className="px-6 py-3 text-right">API Key</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {platforms.map((plat) => (
                      <tr key={plat.id || plat._id} className="hover:bg-stone-50 transition-colors">
                        <td className="px-6 py-4 font-bold text-stone-900">
                          {plat.name}
                        </td>
                        <td className="px-6 py-4 font-mono text-xs text-stone-500">
                          {plat.slug}
                        </td>
                        <td className="px-6 py-4 font-semibold text-amber-600">
                          {(plat.commission_rate * 100).toFixed(1)}%
                        </td>
                        <td className="px-6 py-4 text-xs text-stone-600">
                          {plat.contact_email || '—'}
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`text-xs px-2.5 py-1 rounded-full font-semibold ${
                              plat.is_active
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-red-50 text-red-600'
                            }`}
                          >
                            {plat.is_active ? 'Active' : 'Disabled'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            onClick={() => handleRegenerateKey(plat)}
                            className="text-xs bg-stone-100 hover:bg-stone-200 text-stone-700 px-3 py-1.5 rounded-lg font-semibold transition-all"
                          >
                            Rotate Key
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: GATE DOOR QR SCANNER */}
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

      {/* MODAL: Register Platform */}
      {platformModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 border border-stone-200 shadow-2xl">
            <h3 className="text-xl font-bold text-stone-900">Register Selling Platform</h3>
            <form onSubmit={handleCreatePlatform} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-stone-700 block mb-1">Platform Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. MyPlatform"
                  value={pName}
                  onChange={(e) => {
                    setPName(e.target.value);
                    if (!pSlug) {
                      setPSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '-'));
                    }
                  }}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-700 block mb-1">Slug (Identifier)</label>
                <input
                  type="text"
                  required
                  placeholder="my-platform"
                  value={pSlug}
                  onChange={(e) => setPSlug(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-700 block mb-1">Commission Rate (%)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  required
                  value={pCommRate}
                  onChange={(e) => setPCommRate(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
                <span className="text-xs text-stone-400 mt-1 block">e.g. 5 for 5% commission on ticket sales</span>
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-700 block mb-1">Partner Email</label>
                <input
                  type="email"
                  placeholder="partner@example.com"
                  value={pEmail}
                  onChange={(e) => setPEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setPlatformModalOpen(false)}
                  className="px-4 py-2 border border-stone-200 rounded-xl text-sm font-semibold text-stone-600 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-sm font-semibold transition-all shadow-sm"
                >
                  Register Platform
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Newly Generated API Key */}
      {newApiKeyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-5 border border-stone-200 shadow-2xl">
            <div className="flex items-center gap-3 text-amber-500">
              <span className="text-3xl">🔑</span>
              <div>
                <h3 className="text-xl font-bold text-stone-900">Platform API Key Generated</h3>
                <p className="text-xs text-stone-500">{createdPlatformName}</p>
              </div>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-800 leading-relaxed">
              ⚠️ <strong>Copy this secret key immediately.</strong> For security reasons, it will never be displayed again.
            </div>

            <div className="p-3 bg-stone-900 rounded-xl text-amber-300 font-mono text-sm break-all select-all flex items-center justify-between gap-3">
              <span>{createdApiKey}</span>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(createdApiKey);
                  toast.success('API key copied to clipboard');
                }}
                className="shrink-0 bg-stone-800 hover:bg-stone-700 text-white px-3 py-1.5 rounded-lg text-xs"
              >
                Copy
              </button>
            </div>

            <button
              onClick={() => setNewApiKeyModalOpen(false)}
              className="w-full py-2.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-sm font-semibold"
            >
              I have saved the key
            </button>
          </div>
        </div>
      )}

      {/* MODAL: Grant Allocation */}
      {allocModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 border border-stone-200 shadow-2xl">
            <h3 className="text-xl font-bold text-stone-900">Grant Ticket Allocation</h3>
            <form onSubmit={handleCreateAllocation} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-stone-700 block mb-1">Target Event</label>
                <select
                  value={selectedEventId}
                  onChange={(e) => {
                    setSelectedEventId(e.target.value);
                    const ev = events.find((x) => (x.id || x._id) === e.target.value);
                    if (ev && ev.ticket_categories?.length > 0) {
                      setSelectedCategoryName(ev.ticket_categories[0].name);
                    }
                  }}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                >
                  {events.map((ev) => {
                    const evId = ev.id || ev._id;
                    return (
                      <option key={evId} value={evId}>
                        {ev.title}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-700 block mb-1">Ticket Category</label>
                <select
                  value={selectedCategoryName}
                  onChange={(e) => setSelectedCategoryName(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                >
                  {currentSelectedEvent?.ticket_categories?.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name} (Cap: {c.total_quantity})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-700 block mb-1">Selling Platform</label>
                <select
                  value={selectedPlatformId}
                  onChange={(e) => setSelectedPlatformId(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                >
                  {platforms.map((p) => {
                    const pId = p.id || p._id;
                    return (
                      <option key={pId} value={pId}>
                        {p.name} ({p.slug})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-700 block mb-1">Allocated Ticket Quantity</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={allocQuantity}
                  onChange={(e) => setAllocQuantity(parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setAllocModalOpen(false)}
                  className="px-4 py-2 border border-stone-200 rounded-xl text-sm font-semibold text-stone-600 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-sm font-semibold transition-all shadow-sm"
                >
                  Grant Allocation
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
            <h3 className="text-xl font-bold text-stone-900">Record Payout Settlement</h3>
            <p className="text-xs text-stone-500">
              Disbursing payout to <strong>{settlePlatformName}</strong>.
            </p>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-stone-700 block mb-1">Settlement Reference / Bank Ref</label>
                <input
                  type="text"
                  value={settleRef}
                  onChange={(e) => setSettleRef(e.target.value)}
                  placeholder="e.g. SETTLE-CONNECTIPS-TXN-1234"
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSettleModalOpen(false)}
                className="px-4 py-2 border border-stone-200 rounded-xl text-sm font-semibold text-stone-600 hover:bg-stone-50"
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

      {/* Confirmation Dialog */}
      <ConfirmDialog
        isOpen={confirmOpen}
        title={confirmTitle}
        message={confirmMessage}
        onConfirm={() => {
          confirmAction?.();
          setConfirmOpen(false);
        }}
        onClose={() => setConfirmOpen(false)}
      />
    </div>
  );
}
