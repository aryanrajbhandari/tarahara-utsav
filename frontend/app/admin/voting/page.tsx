'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { adminApi } from '@/lib/api';
import EmptyState from '@/components/shared/EmptyState';
import ConfirmDialog from '@/components/shared/ConfirmDialog';

interface VotingCampaign {
  id?: string;
  _id?: string;
  title: string;
  slug: string;
  description: string;
  event_id?: string;
  event_title?: string;
  event_slug?: string;
  start_datetime: string;
  end_datetime: string;
  cover_image?: string;
  is_active: boolean;
  price_per_vote?: number;
  contestants_count?: number;
  total_votes?: number;
  created_at?: string;
}

interface Contestant {
  id?: string;
  _id?: string;
  campaign_id: string;
  name: string;
  contestant_number: string;
  bio?: string;
  image?: string;
  total_votes: number;
}

interface EventOption {
  id?: string;
  _id?: string;
  title: string;
  slug?: string;
}

export default function AdminVotingPage() {
  const [campaigns, setCampaigns] = useState<VotingCampaign[]>([]);
  const [events, setEvents] = useState<EventOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Campaign Modal State
  const [campaignModalOpen, setCampaignModalOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<VotingCampaign | null>(null);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [eventId, setEventId] = useState('');
  const [startDatetime, setStartDatetime] = useState('');
  const [endDatetime, setEndDatetime] = useState('');
  const [pricePerVote, setPricePerVote] = useState<number>(10);
  const [coverImage, setCoverImage] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [submittingCampaign, setSubmittingCampaign] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  // Contestant Manager Modal State
  const [contestantsModalOpen, setContestantsModalOpen] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState<VotingCampaign | null>(null);
  const [contestants, setContestants] = useState<Contestant[]>([]);
  const [loadingContestants, setLoadingContestants] = useState(false);

  // Contestant Form State
  const [editingContestant, setEditingContestant] = useState<Contestant | null>(null);
  const [contestantName, setContestantName] = useState('');
  const [contestantNumber, setContestantNumber] = useState('');
  const [contestantBio, setContestantBio] = useState('');
  const [contestantImage, setContestantImage] = useState('');
  const [submittingContestant, setSubmittingContestant] = useState(false);
  const [uploadingContestantPhoto, setUploadingContestantPhoto] = useState(false);
  const [showAddContestantForm, setShowAddContestantForm] = useState(false);

  // Delete Confirm Dialogs
  const [deleteCampaignConfirmOpen, setDeleteCampaignConfirmOpen] = useState(false);
  const [campaignToDelete, setCampaignToDelete] = useState<VotingCampaign | null>(null);
  const [deleteContestantConfirmOpen, setDeleteContestantConfirmOpen] = useState(false);
  const [contestantToDelete, setContestantToDelete] = useState<Contestant | null>(null);

  // Allocation & Live Report Modal State
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [selectedCampaignReport, setSelectedCampaignReport] = useState<VotingCampaign | null>(null);
  const [campaignReport, setCampaignReport] = useState<any>(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [platformsList, setPlatformsList] = useState<any[]>([]);
  const [newAllocPlatformId, setNewAllocPlatformId] = useState('');
  const [newAllocVotes, setNewAllocVotes] = useState(1000);
  const [submittingAlloc, setSubmittingAlloc] = useState(false);
  const [reconciling, setReconciling] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [campRes, evRes] = await Promise.all([
        adminApi.listVotingCampaigns({ limit: 100 }),
        adminApi.listEvents({ limit: 100 }),
      ]);
      setCampaigns(campRes.data.data ?? []);
      setEvents(evRes.data.data ?? []);
    } catch (err) {
      toast.error('Failed to load voting campaigns or events.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const generateSlug = () => {
    if (!title.trim()) {
      return toast.error('Please enter a title first.');
    }
    const clean = title
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const rand = Math.floor(100 + Math.random() * 900);
    setSlug(`${clean}-${rand}`);
  };

  // Campaign Modals
  const openCreateCampaignModal = () => {
    setEditingCampaign(null);
    setTitle('');
    setSlug('');
    setDescription('');
    setEventId('');
    setStartDatetime('');
    setEndDatetime('');
    setPricePerVote(10);
    setCoverImage('');
    setIsActive(true);
    setCampaignModalOpen(true);
  };

  const openEditCampaignModal = (camp: VotingCampaign) => {
    setEditingCampaign(camp);
    setTitle(camp.title);
    setSlug(camp.slug);
    setDescription(camp.description);
    setEventId(camp.event_id || '');
    setPricePerVote(camp.price_per_vote ?? 10);

    if (camp.start_datetime) {
      const sDate = new Date(camp.start_datetime);
      setStartDatetime(new Date(sDate.getTime() - sDate.getTimezoneOffset() * 60000).toISOString().slice(0, 16));
    } else {
      setStartDatetime('');
    }
    if (camp.end_datetime) {
      const eDate = new Date(camp.end_datetime);
      setEndDatetime(new Date(eDate.getTime() - eDate.getTimezoneOffset() * 60000).toISOString().slice(0, 16));
    } else {
      setEndDatetime('');
    }

    setCoverImage(camp.cover_image ?? '');
    setIsActive(camp.is_active);
    setCampaignModalOpen(true);
  };

  const handleCampaignFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingCover(true);
    try {
      const file = files[0];
      const res = await adminApi.uploadImage(file, 'event');
      if (res.data?.url) {
        setCoverImage(res.data.url);
        toast.success('Cover image uploaded!');
      }
    } catch (err) {
      toast.error('Image upload failed.');
      console.error(err);
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSubmitCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !slug.trim() || !description.trim() || !startDatetime || !endDatetime) {
      return toast.error('Please fill in all required fields (Title, Slug, Description, Dates).');
    }

    setSubmittingCampaign(true);
    const payload = {
      title: title.trim(),
      slug: slug.trim(),
      description: description.trim(),
      event_id: eventId.trim() || undefined,
      start_datetime: new Date(startDatetime).toISOString(),
      end_datetime: new Date(endDatetime).toISOString(),
      price_per_vote: Number(pricePerVote) >= 0 ? Number(pricePerVote) : 10,
      cover_image: coverImage.trim() || undefined,
      is_active: isActive,
    };

    try {
      const campId = editingCampaign?.id ?? editingCampaign?._id;
      if (editingCampaign && campId) {
        await adminApi.updateVotingCampaign(campId, payload);
        toast.success('Campaign updated successfully!');
      } else {
        await adminApi.createVotingCampaign(payload);
        toast.success('Voting campaign scheduled successfully!');
      }
      setCampaignModalOpen(false);
      fetchData();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to save campaign.');
      console.error(err);
    } finally {
      setSubmittingCampaign(false);
    }
  };

  const confirmDeleteCampaign = async () => {
    if (!campaignToDelete) return;
    const campId = campaignToDelete.id ?? campaignToDelete._id;
    if (!campId) return;
    setActionLoading(campId);
    try {
      await adminApi.deleteVotingCampaign(campId);
      setCampaigns((prev) => prev.filter((c) => (c.id !== campId && c._id !== campId)));
      toast.success('Voting campaign and contestants deleted successfully.');
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to delete campaign.');
    } finally {
      setActionLoading(null);
      setCampaignToDelete(null);
      setDeleteCampaignConfirmOpen(false);
    }
  };

  // Contestant Manager
  const openContestantsManager = async (camp: VotingCampaign) => {
    setSelectedCampaign(camp);
    setContestantsModalOpen(true);
    setShowAddContestantForm(false);
    resetContestantForm();
    await fetchContestants(camp.id ?? camp._id ?? '');
  };

  const fetchContestants = async (campaignId: string) => {
    if (!campaignId) return;
    setLoadingContestants(true);
    try {
      const res = await adminApi.listCampaignContestants(campaignId);
      setContestants(res.data.data ?? []);
    } catch (err) {
      toast.error('Failed to load contestants list.');
      console.error(err);
    } finally {
      setLoadingContestants(false);
    }
  };

  const resetContestantForm = () => {
    setEditingContestant(null);
    setContestantName('');
    setContestantNumber('');
    setContestantBio('');
    setContestantImage('');
  };

  const handleContestantPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingContestantPhoto(true);
    try {
      const file = files[0];
      const res = await adminApi.uploadImage(file, 'avatar');
      if (res.data?.url) {
        setContestantImage(res.data.url);
        toast.success('Contestant photo uploaded!');
      }
    } catch (err) {
      toast.error('Failed to upload photo.');
      console.error(err);
    } finally {
      setUploadingContestantPhoto(false);
    }
  };

  const handleSaveContestant = async (e: React.FormEvent) => {
    e.preventDefault();
    const campId = selectedCampaign?.id ?? selectedCampaign?._id;
    if (!campId) return;

    if (!contestantName.trim() || !contestantNumber.trim()) {
      return toast.error('Contestant Name and Contestant Number are required.');
    }

    setSubmittingContestant(true);
    try {
      const contestantId = editingContestant?.id ?? editingContestant?._id;
      if (editingContestant && contestantId) {
        await adminApi.updateContestant(contestantId, {
          name: contestantName.trim(),
          contestant_number: contestantNumber.trim(),
          bio: contestantBio.trim() || undefined,
          image: contestantImage.trim() || undefined,
        });
        toast.success('Contestant updated successfully!');
      } else {
        await adminApi.createContestant({
          campaign_id: campId,
          name: contestantName.trim(),
          contestant_number: contestantNumber.trim(),
          bio: contestantBio.trim() || undefined,
          image: contestantImage.trim() || undefined,
        });
        toast.success('Contestant added to campaign!');
      }
      resetContestantForm();
      setShowAddContestantForm(false);
      await fetchContestants(campId);
      fetchData(); // update contestant count on table
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to save contestant.');
    } finally {
      setSubmittingContestant(false);
    }
  };

  const openEditContestant = (c: Contestant) => {
    setEditingContestant(c);
    setContestantName(c.name);
    setContestantNumber(c.contestant_number);
    setContestantBio(c.bio ?? '');
    setContestantImage(c.image ?? '');
    setShowAddContestantForm(true);
  };

  const confirmDeleteContestant = async () => {
    if (!contestantToDelete) return;
    const cId = contestantToDelete.id ?? contestantToDelete._id;
    const campId = selectedCampaign?.id ?? selectedCampaign?._id;
    if (!cId) return;

    try {
      await adminApi.deleteContestant(cId);
      setContestants((prev) => prev.filter((c) => (c.id !== cId && c._id !== cId)));
      toast.success('Contestant removed from campaign.');
      if (campId) fetchContestants(campId);
      fetchData();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to remove contestant.');
    } finally {
      setContestantToDelete(null);
      setDeleteContestantConfirmOpen(false);
    }
  };

  const openReportManager = async (camp: VotingCampaign) => {
    setSelectedCampaignReport(camp);
    setReportModalOpen(true);
    setLoadingReport(true);
    const campId = camp.id ?? camp._id ?? '';
    try {
      const [repRes, platRes] = await Promise.all([
        adminApi.getCampaignVoteReport(campId),
        adminApi.listVotingPlatforms(),
      ]);
      setCampaignReport(repRes.data);
      const plats = platRes.data?.data ?? [];
      setPlatformsList(plats);
      if (plats.length > 0) {
        setNewAllocPlatformId(plats[0]._id || plats[0].id || '');
      }
    } catch (e) {
      toast.error('Failed to load campaign report.');
      console.error(e);
    } finally {
      setLoadingReport(false);
    }
  };

  const handleCreateAllocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCampaignReport || !newAllocPlatformId) return;
    const campId = selectedCampaignReport.id ?? selectedCampaignReport._id ?? '';
    setSubmittingAlloc(true);
    try {
      await adminApi.createVoteAllocation({
        campaign_id: campId,
        platform_id: newAllocPlatformId,
        allocated_votes: Number(newAllocVotes),
      });
      toast.success('Vote allocation granted successfully!');
      const repRes = await adminApi.getCampaignVoteReport(campId);
      setCampaignReport(repRes.data);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to create allocation.');
    } finally {
      setSubmittingAlloc(false);
    }
  };

  const handleReconcileCounters = async () => {
    if (!selectedCampaignReport) return;
    const campId = selectedCampaignReport.id ?? selectedCampaignReport._id ?? '';
    setReconciling(true);
    try {
      const res = await adminApi.reconcileCampaign(campId);
      toast.success(res.data?.message || 'Counters reconciled successfully!');
      const repRes = await adminApi.getCampaignVoteReport(campId);
      setCampaignReport(repRes.data);
      fetchData();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Reconciliation failed.');
    } finally {
      setReconciling(false);
    }
  };

  const totalCampaigns = campaigns.length;
  const activeCampaigns = campaigns.filter((c) => c.is_active).length;
  const totalVotesAcrossAll = campaigns.reduce((acc, c) => acc + (c.total_votes || 0), 0);
  const totalContestantsAcrossAll = campaigns.reduce((acc, c) => acc + (c.contestants_count || 0), 0);

  return (
    <div className="p-7">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-serif text-3xl font-light">Community Voting</h1>
          <p className="text-stone-400 text-xs mt-1">Schedule event voting, manage contestant rosters, and monitor live tallies</p>
        </div>

        <button
          onClick={openCreateCampaignModal}
          className="bg-stone-900 text-amber-400 font-semibold py-2.5 px-5 rounded-xl border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all text-xs"
        >
          + Create Campaign
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-sm">
          <p className="text-stone-400 text-[10px] uppercase font-bold tracking-wider">Total Campaigns</p>
          <p className="font-serif text-2xl font-light text-stone-900 mt-1">{totalCampaigns}</p>
        </div>
        <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-sm">
          <p className="text-stone-400 text-[10px] uppercase font-bold tracking-wider">Active Campaigns</p>
          <p className="font-serif text-2xl font-light text-green-600 mt-1">{activeCampaigns}</p>
        </div>
        <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-sm">
          <p className="text-stone-400 text-[10px] uppercase font-bold tracking-wider">Total Contestants</p>
          <p className="font-serif text-2xl font-light text-amber-600 mt-1">{totalContestantsAcrossAll}</p>
        </div>
        <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-sm">
          <p className="text-stone-400 text-[10px] uppercase font-bold tracking-wider">Total Votes Cast</p>
          <p className="font-serif text-2xl font-light text-stone-900 mt-1">{totalVotesAcrossAll}</p>
        </div>
      </div>

      {/* Campaigns Table */}
      {loading ? (
        <div className="animate-pulse bg-white rounded-3xl h-64 border border-stone-200" />
      ) : campaigns.length === 0 ? (
        <EmptyState
          icon="🏆"
          title="No voting campaigns found"
          description="Create your first community voting campaign to engage audience participation for upcoming events and festivals."
          actionLabel="Create Campaign"
          onAction={openCreateCampaignModal}
          accentColor="amber"
        />
      ) : (
        <div className="bg-white border border-stone-200 rounded-3xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm admin-table border-collapse">
              <thead>
                <tr className="bg-stone-50/75 border-b border-stone-100 text-stone-500 text-left">
                  <th className="p-4 pl-6 font-medium text-xs uppercase tracking-wide">Campaign</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Linked Event</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Timeline & Status</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Contestants & Votes</th>
                  <th className="p-4 pr-6 font-medium text-xs uppercase tracking-wide text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {campaigns.map((camp) => {
                  const campId = camp.id ?? camp._id ?? '';
                  const now = new Date();
                  const startDt = new Date(camp.start_datetime);
                  const endDt = new Date(camp.end_datetime);
                  const isUpcoming = now < startDt;
                  const isEnded = now > endDt;

                  return (
                    <tr key={campId} className="hover:bg-stone-50/30 transition-colors">
                      <td className="p-4 pl-6">
                        <div className="flex items-center gap-3">
                          {camp.cover_image ? (
                            <img src={camp.cover_image} alt="" className="w-12 h-9 rounded-lg object-cover border border-stone-100" />
                          ) : (
                            <div className="w-12 h-9 rounded-lg bg-amber-50 flex items-center justify-center text-xs text-amber-700">🏆</div>
                          )}
                          <div>
                            <p className="font-semibold text-stone-900">{camp.title}</p>
                            <p className="text-[10px] text-stone-400 font-mono">/{camp.slug}</p>
                          </div>
                        </div>
                      </td>

                      <td className="p-4">
                        {camp.event_id ? (
                          <span className="text-xs font-medium text-stone-800 block">
                            {camp.event_title || 'Linked Event'}
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold tracking-wide uppercase px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 border border-stone-200 inline-block">
                            Standalone
                          </span>
                        )}
                      </td>

                      <td className="p-4 text-xs">
                        <div className="space-y-1">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full inline-block ${
                              !camp.is_active
                                ? 'bg-stone-100 text-stone-500'
                                : isEnded
                                ? 'bg-red-50 text-red-600 border border-red-200'
                                : isUpcoming
                                ? 'bg-blue-50 text-blue-600 border border-blue-200'
                                : 'bg-green-50 text-green-700 border border-green-200'
                            }`}
                          >
                            {!camp.is_active ? 'Inactive' : isEnded ? 'Ended' : isUpcoming ? 'Upcoming' : 'Active'}
                          </span>
                          <p className="text-[10px] text-stone-400">
                            {startDt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} –{' '}
                            {endDt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                          </p>
                        </div>
                      </td>

                      <td className="p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-stone-800 bg-stone-100 px-2.5 py-1 rounded-lg">
                            👤 {camp.contestants_count ?? 0} contestants
                          </span>
                          <span className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200/60 px-2.5 py-1 rounded-lg">
                            🗳️ {camp.total_votes ?? 0} votes
                          </span>
                          <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200/60 px-2.5 py-1 rounded-lg">
                            💰 Rs. {camp.price_per_vote ?? 10} / vote
                          </span>
                        </div>
                      </td>

                      <td className="p-4 pr-6 text-right space-x-2">
                        <button
                          onClick={() => openReportManager(camp)}
                          className="text-stone-900 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold px-2.5 py-1 rounded-lg transition-colors"
                        >
                          📊 Allocations & Reports
                        </button>
                        <button
                          onClick={() => openContestantsManager(camp)}
                          className="text-stone-900 bg-amber-400/20 hover:bg-amber-400 text-amber-900 text-xs font-semibold px-2.5 py-1 rounded-lg transition-colors"
                        >
                          👥 Contestants ({camp.contestants_count ?? 0})
                        </button>
                        <button
                          onClick={() => openEditCampaignModal(camp)}
                          className="text-amber-600 hover:text-amber-800 text-xs font-medium"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => {
                            setCampaignToDelete(camp);
                            setDeleteCampaignConfirmOpen(true);
                          }}
                          className="text-red-500 hover:text-red-700 text-xs font-medium"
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
        </div>
      )}

      {/* Campaign Create/Edit Modal */}
      <AnimatePresence>
        {campaignModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setCampaignModalOpen(false)} className="fixed inset-0 bg-stone-950/40 backdrop-blur-sm" />

            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border border-stone-200 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl relative z-10 max-h-[90vh] flex flex-col"
            >
              <div className="px-6 py-5 border-b border-stone-100 flex justify-between items-center bg-stone-50/50">
                <div>
                  <h3 className="font-serif text-xl font-light">
                    {editingCampaign ? 'Edit Voting Campaign' : 'Create Voting Campaign'}
                  </h3>
                  <p className="text-stone-400 text-[10px] mt-0.5">Configure campaign details, schedule dates, and link to festival events</p>
                </div>
                <button onClick={() => setCampaignModalOpen(false)} className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 hover:bg-stone-200 transition-colors text-xs">✕</button>
              </div>

              <form onSubmit={handleSubmitCampaign} className="flex-1 overflow-y-auto p-6 space-y-4">
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Campaign Title *</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Dharan Music Festival 2026 - Best Performer"
                    className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition"
                  />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">URL Slug *</label>
                    <input
                      type="text"
                      required
                      value={slug}
                      onChange={(e) => setSlug(e.target.value)}
                      placeholder="e.g. dharan-music-fest-2026"
                      className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition font-mono"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={generateSlug}
                      className="w-full bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold text-xs py-2.5 rounded-xl transition"
                    >
                      ⚡ Auto-Generate
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Linked Event (Optional)</label>
                  <select
                    value={eventId}
                    onChange={(e) => setEventId(e.target.value)}
                    className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm bg-white outline-none focus:border-amber-400 transition"
                  >
                    <option value="">None (Independent / Standalone Campaign)</option>
                    {events.map((ev) => (
                      <option key={ev.id ?? ev._id} value={ev.id ?? ev._id}>
                        {ev.title}
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-stone-400 mt-1">Optionally link this campaign to an event, or leave as standalone.</p>
                </div>

                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Description *</label>
                  <textarea
                    required
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe the voting criteria, rules, and rewards for the winners..."
                    className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Start Date & Time *</label>
                    <input
                      type="datetime-local"
                      required
                      value={startDatetime}
                      onChange={(e) => setStartDatetime(e.target.value)}
                      className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">End Date & Time *</label>
                    <input
                      type="datetime-local"
                      required
                      value={endDatetime}
                      onChange={(e) => setEndDatetime(e.target.value)}
                      className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">
                    Price Per Vote (NPR) *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-xs text-stone-400 font-mono font-medium">Rs.</span>
                    <input
                      type="number"
                      required
                      min="0"
                      step="1"
                      value={pricePerVote}
                      onChange={(e) => setPricePerVote(Number(e.target.value))}
                      placeholder="e.g. 10"
                      className="w-full pl-10 pr-4 py-2 border border-stone-200 rounded-xl text-sm outline-none focus:border-amber-400 transition"
                    />
                  </div>
                  <p className="text-[10px] text-stone-400 mt-1">
                    Each vote will cost this amount. Online payment is processed exclusively via ConnectIPS. Set 0 for free/complimentary voting.
                  </p>
                </div>

                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Cover Banner Photo</label>
                  <div className="flex gap-2 mb-2">
                    <input
                      type="url"
                      value={coverImage}
                      onChange={(e) => setCoverImage(e.target.value)}
                      placeholder="Paste image URL..."
                      className="flex-1 border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition"
                    />
                    <label className="cursor-pointer bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold py-2 px-4 rounded-xl transition flex items-center shrink-0">
                      📁 Upload
                      <input type="file" accept="image/*" onChange={handleCampaignFileUpload} className="hidden" />
                    </label>
                  </div>
                  {uploadingCover && <p className="text-xs text-stone-400 animate-pulse">Uploading cover image...</p>}
                </div>

                <div className="pt-2">
                  <label className="flex items-center gap-2 text-sm text-stone-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="rounded text-amber-500 focus:ring-amber-400 w-4 h-4 border-stone-300"
                    />
                    Is Active (Visible for public voting)
                  </label>
                </div>

                <div className="pt-4 border-t border-stone-100 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setCampaignModalOpen(false)}
                    className="border border-stone-200 text-stone-600 text-xs font-medium py-2.5 px-5 rounded-xl hover:bg-stone-50 transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingCampaign || uploadingCover}
                    className="bg-stone-900 text-amber-400 border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all font-semibold text-xs py-2.5 px-6 rounded-xl disabled:opacity-40"
                  >
                    {submittingCampaign ? 'Saving…' : 'Save Campaign'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Contestant Manager Modal */}
      <AnimatePresence>
        {contestantsModalOpen && selectedCampaign && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setContestantsModalOpen(false)} className="fixed inset-0 bg-stone-950/40 backdrop-blur-sm" />

            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border border-stone-200 rounded-3xl w-full max-w-4xl overflow-hidden shadow-2xl relative z-10 max-h-[90vh] flex flex-col"
            >
              {/* Header */}
              <div className="px-6 py-5 border-b border-stone-100 flex justify-between items-center bg-stone-50/50">
                <div>
                  <h3 className="font-serif text-xl font-light">Contestants Roster</h3>
                  <p className="text-stone-400 text-[10px] mt-0.5">
                    Campaign: <span className="font-semibold text-stone-700">{selectedCampaign.title}</span>
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => {
                      resetContestantForm();
                      setShowAddContestantForm(!showAddContestantForm);
                    }}
                    className="bg-stone-900 text-amber-400 text-xs font-semibold px-4 py-2 rounded-xl hover:bg-amber-400 hover:text-stone-900 transition-all"
                  >
                    {showAddContestantForm ? '✕ Close Form' : '+ Add Contestant'}
                  </button>
                  <button onClick={() => setContestantsModalOpen(false)} className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 hover:bg-stone-200 transition-colors text-xs">✕</button>
                </div>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* Collapsible Add/Edit Form */}
                <AnimatePresence>
                  {showAddContestantForm && (
                    <motion.form
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      onSubmit={handleSaveContestant}
                      className="bg-amber-50/50 border border-amber-200/80 rounded-2xl p-5 space-y-4 shadow-sm"
                    >
                      <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
                        {editingContestant ? 'Edit Contestant Details' : 'Add New Contestant'}
                      </p>

                      <div className="grid grid-cols-3 gap-4">
                        <div className="col-span-2">
                          <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-500 block mb-1">Contestant Name *</label>
                          <input
                            type="text"
                            required
                            value={contestantName}
                            onChange={(e) => setContestantName(e.target.value)}
                            placeholder="e.g. Aarav Sharma"
                            className="w-full border border-stone-200 rounded-xl px-3.5 py-2 text-xs bg-white outline-none focus:border-amber-400 transition"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-500 block mb-1">Contestant No. *</label>
                          <input
                            type="text"
                            required
                            value={contestantNumber}
                            onChange={(e) => setContestantNumber(e.target.value)}
                            placeholder="e.g. 01 or C-101"
                            className="w-full border border-stone-200 rounded-xl px-3.5 py-2 text-xs bg-white outline-none focus:border-amber-400 transition font-mono"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-500 block mb-1">Bio / Performance Description</label>
                        <textarea
                          rows={2}
                          value={contestantBio}
                          onChange={(e) => setContestantBio(e.target.value)}
                          placeholder="Brief information about their background or musical performance..."
                          className="w-full border border-stone-200 rounded-xl px-3.5 py-2 text-xs bg-white outline-none focus:border-amber-400 transition"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-500 block mb-1">Profile Photo</label>
                        <div className="flex gap-2">
                          <input
                            type="url"
                            value={contestantImage}
                            onChange={(e) => setContestantImage(e.target.value)}
                            placeholder="Paste photo URL..."
                            className="flex-1 border border-stone-200 rounded-xl px-3.5 py-2 text-xs bg-white outline-none focus:border-amber-400 transition"
                          />
                          <label className="cursor-pointer bg-stone-900 text-white text-xs font-semibold py-2 px-4 rounded-xl hover:bg-stone-800 transition flex items-center shrink-0">
                            📷 Upload Photo
                            <input type="file" accept="image/*" onChange={handleContestantPhotoUpload} className="hidden" />
                          </label>
                        </div>
                        {uploadingContestantPhoto && <p className="text-xs text-stone-400 animate-pulse mt-1">Uploading photo...</p>}
                      </div>

                      <div className="flex justify-end gap-2 pt-2 border-t border-amber-200/50">
                        <button
                          type="button"
                          onClick={() => {
                            resetContestantForm();
                            setShowAddContestantForm(false);
                          }}
                          className="px-4 py-2 border border-stone-200 rounded-xl text-xs font-medium bg-white hover:bg-stone-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={submittingContestant || uploadingContestantPhoto}
                          className="px-5 py-2 bg-stone-900 text-amber-400 rounded-xl text-xs font-semibold hover:bg-amber-400 hover:text-stone-900 transition-all disabled:opacity-40"
                        >
                          {submittingContestant ? 'Saving…' : editingContestant ? 'Update Contestant' : 'Add Contestant'}
                        </button>
                      </div>
                    </motion.form>
                  )}
                </AnimatePresence>

                {/* Contestants Cards Grid */}
                {loadingContestants ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="animate-pulse bg-stone-100 rounded-2xl h-44 border border-stone-200" />
                    ))}
                  </div>
                ) : contestants.length === 0 ? (
                  <div className="text-center py-12 text-stone-400 bg-stone-50 rounded-2xl border border-dashed border-stone-200">
                    <p className="text-3xl mb-2">👤</p>
                    <p className="font-serif text-base">No contestants registered yet</p>
                    <p className="text-xs mt-1">Click "+ Add Contestant" above to register participants.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {contestants.map((c, idx) => {
                      const cId = c.id ?? c._id ?? '';
                      return (
                        <div
                          key={cId}
                          className="bg-white border border-stone-200 rounded-2xl p-4 flex flex-col justify-between shadow-sm relative group hover:border-amber-400/60 transition-all"
                        >
                          <div className="absolute top-3 left-3 bg-stone-900/80 text-amber-400 text-[10px] font-bold px-2 py-0.5 rounded-full z-10">
                            #{idx + 1}
                          </div>

                          <div className="flex items-center gap-3 mb-3">
                            <div className="w-14 h-14 rounded-xl overflow-hidden bg-stone-100 border border-stone-200 shrink-0 flex items-center justify-center">
                              {c.image ? (
                                <img src={c.image} alt={c.name} className="w-full h-full object-cover object-top" />
                              ) : (
                                <span className="text-xl">👤</span>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold text-stone-900 text-sm truncate">{c.name}</p>
                              <span className="text-[10px] font-mono text-stone-400 bg-stone-100 px-1.5 py-0.5 rounded inline-block mt-0.5">
                                No. {c.contestant_number}
                              </span>
                            </div>
                          </div>

                          {c.bio && (
                            <p className="text-[11px] text-stone-500 line-clamp-2 mb-3 leading-relaxed">
                              {c.bio}
                            </p>
                          )}

                          <div className="pt-3 border-t border-stone-100 flex items-center justify-between mt-auto">
                            <div className="text-left">
                              <span className="text-[9px] uppercase tracking-wide text-stone-400 block font-bold">Total Votes</span>
                              <span className="font-serif text-lg font-semibold text-amber-600">{c.total_votes}</span>
                            </div>
                            <div className="flex gap-2">
                              <button
                                onClick={() => openEditContestant(c)}
                                className="text-xs text-amber-600 hover:text-amber-800 font-medium"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => {
                                  setContestantToDelete(c);
                                  setDeleteContestantConfirmOpen(true);
                                }}
                                className="text-xs text-red-500 hover:text-red-700 font-medium"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Allocations & Live Report Modal */}
      <AnimatePresence>
        {reportModalOpen && selectedCampaignReport && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setReportModalOpen(false)}
              className="fixed inset-0 bg-stone-950/40 backdrop-blur-sm"
            />

            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border border-stone-200 rounded-3xl w-full max-w-4xl overflow-hidden shadow-2xl relative z-10 max-h-[90vh] flex flex-col"
            >
              {/* Header */}
              <div className="px-6 py-5 border-b border-stone-100 flex justify-between items-center bg-stone-50/50">
                <div>
                  <h3 className="font-serif text-xl font-light">
                    Platform Allocations &amp; Audit Report
                  </h3>
                  <p className="text-stone-400 text-[10px] mt-0.5">
                    Campaign:{' '}
                    <span className="font-semibold text-stone-700">
                      {selectedCampaignReport.title}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={handleReconcileCounters}
                    disabled={reconciling}
                    className="bg-amber-400/20 hover:bg-amber-400 text-amber-900 border border-amber-400/30 text-xs font-semibold px-3 py-1.5 rounded-xl transition-all disabled:opacity-40"
                  >
                    {reconciling ? 'Reconciling…' : '⚡ Reconcile Counters'}
                  </button>
                  <button
                    onClick={() => setReportModalOpen(false)}
                    className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 hover:bg-stone-200 transition-colors text-xs"
                  >
                    ✕
                  </button>
                </div>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {loadingReport ? (
                  <div className="animate-pulse space-y-4">
                    <div className="h-20 bg-stone-100 rounded-2xl" />
                    <div className="h-44 bg-stone-100 rounded-2xl" />
                  </div>
                ) : campaignReport ? (
                  <>
                    {/* KPI Summary */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4">
                        <span className="text-[10px] uppercase font-bold text-stone-400 block tracking-wider">
                          Total Votes (Tallies)
                        </span>
                        <span className="font-serif text-2xl font-light text-stone-900 mt-1 block">
                          {(campaignReport.total_votes ?? 0).toLocaleString()}
                        </span>
                      </div>
                      <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4">
                        <span className="text-[10px] uppercase font-bold text-stone-400 block tracking-wider">
                          Confirmed Votes (Audit)
                        </span>
                        <span className="font-serif text-2xl font-light text-amber-600 mt-1 block">
                          {(campaignReport.total_confirmed_votes ?? campaignReport.total_votes ?? 0).toLocaleString()}
                        </span>
                      </div>
                      <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4">
                        <span className="text-[10px] uppercase font-bold text-stone-400 block tracking-wider">
                          Transactions (DB)
                        </span>
                        <span className="font-serif text-2xl font-light text-stone-700 mt-1 block">
                          {(campaignReport.total_vote_records ?? 0).toLocaleString()}
                        </span>
                      </div>
                      <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4">
                        <span className="text-[10px] uppercase font-bold text-stone-400 block tracking-wider">
                          Total Revenue (Paid)
                        </span>
                        <span className="font-serif text-2xl font-light text-emerald-700 mt-1 block">
                          Rs. {(campaignReport.total_revenue ?? 0).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between bg-stone-50/70 border border-stone-200 rounded-xl px-4 py-2.5 text-xs">
                      <span className="text-stone-500 font-medium">
                        Live Integrity Check (Candidate Tallies vs Confirmed Records):
                      </span>
                      <span
                        className={`text-xs font-bold px-2.5 py-1 rounded-full inline-block ${
                          (campaignReport.total_votes ?? 0) ===
                          (campaignReport.total_confirmed_votes ?? campaignReport.total_votes ?? 0)
                            ? 'bg-green-100 text-green-700'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {(campaignReport.total_votes ?? 0) ===
                        (campaignReport.total_confirmed_votes ?? campaignReport.total_votes ?? 0)
                          ? '✓ 100% In Sync (Tamper-Free)'
                          : '⚠️ Divergence Detected (Click Reconcile)'}
                      </span>
                    </div>

                    {/* Platform Allocations List */}
                    <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-sm">
                      <div className="p-4 border-b border-stone-100 flex justify-between items-center bg-stone-50/50">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-stone-700">
                          Active Platform Allocations
                        </h4>
                        <span className="text-[10px] text-stone-400">
                          {campaignReport.allocations?.length ?? 0} Allocations configured
                        </span>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                          <thead>
                            <tr className="bg-stone-50/75 border-b border-stone-100 text-stone-400 text-[10px] uppercase">
                              <th className="p-3 pl-4">Platform</th>
                              <th className="p-3">Allocated</th>
                              <th className="p-3">Used</th>
                              <th className="p-3">Remaining</th>
                              <th className="p-3">DB Records</th>
                              <th className="p-3 pr-4">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-stone-100">
                            {campaignReport.allocations?.map((al: any) => (
                              <tr key={al.allocation_id} className="hover:bg-stone-50/40">
                                <td className="p-3 pl-4">
                                  <span className="font-semibold text-stone-900 block">
                                    {al.platform_name}
                                  </span>
                                  <span className="text-[10px] font-mono text-stone-400">
                                    /{al.platform_slug}
                                  </span>
                                </td>
                                <td className="p-3 font-semibold text-stone-800">
                                  {al.allocated_votes.toLocaleString()}
                                </td>
                                <td className="p-3 font-semibold text-amber-600">
                                  {al.used_votes.toLocaleString()}
                                </td>
                                <td className="p-3 font-semibold text-stone-700">
                                  {al.remaining_votes.toLocaleString()}
                                </td>
                                <td className="p-3 text-stone-500 font-mono">
                                  {al.vote_count_from_records ?? al.used_votes}
                                </td>
                                <td className="p-3 pr-4">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                      al.status === 'active'
                                        ? 'bg-green-100 text-green-700'
                                        : al.status === 'depleted'
                                        ? 'bg-red-100 text-red-700'
                                        : 'bg-stone-100 text-stone-500'
                                    }`}
                                  >
                                    {al.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Grant New Allocation Form */}
                    <form
                      onSubmit={handleCreateAllocation}
                      className="bg-stone-50 border border-stone-200 rounded-2xl p-4 space-y-3"
                    >
                      <h4 className="text-xs font-bold uppercase tracking-wider text-stone-700">
                        + Grant Voting Capacity to Platform
                      </h4>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="text-[10px] uppercase font-bold text-stone-400 block mb-1">
                            Platform
                          </label>
                          <select
                            value={newAllocPlatformId}
                            onChange={(e) => setNewAllocPlatformId(e.target.value)}
                            className="w-full border border-stone-200 rounded-xl px-3 py-2 text-xs bg-white outline-none focus:border-amber-400"
                          >
                            {platformsList.map((p) => (
                              <option key={p._id || p.id} value={p._id || p.id}>
                                {p.name} (/{p.slug})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="text-[10px] uppercase font-bold text-stone-400 block mb-1">
                            Allocated Votes Capacity
                          </label>
                          <input
                            type="number"
                            min="1"
                            required
                            value={newAllocVotes}
                            onChange={(e) => setNewAllocVotes(Number(e.target.value))}
                            className="w-full border border-stone-200 rounded-xl px-3 py-2 text-xs bg-white outline-none focus:border-amber-400"
                          />
                        </div>

                        <div className="flex items-end">
                          <button
                            type="submit"
                            disabled={submittingAlloc}
                            className="w-full bg-stone-900 text-amber-400 font-semibold text-xs py-2 px-4 rounded-xl hover:bg-amber-400 hover:text-stone-900 transition-all disabled:opacity-40"
                          >
                            {submittingAlloc ? 'Granting…' : 'Grant Allocation'}
                          </button>
                        </div>
                      </div>
                    </form>

                    {/* Daily Breakdown */}
                    {campaignReport.daily_breakdown?.length > 0 && (
                      <div className="bg-white border border-stone-200 rounded-2xl p-4">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-stone-700 mb-3">
                          Daily Voting Activity
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          {campaignReport.daily_breakdown.map((d: any) => (
                            <div
                              key={d.date}
                              className="bg-stone-50 border border-stone-200 px-3 py-1.5 rounded-xl text-xs flex items-center gap-2"
                            >
                              <span className="font-mono text-stone-600">{d.date}:</span>
                              <span className="font-semibold text-amber-600">
                                {d.votes} votes
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-center py-12 text-stone-400">
                    No report data available.
                  </p>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Campaign Confirmation */}
      <ConfirmDialog
        isOpen={deleteCampaignConfirmOpen}
        title="Delete Voting Campaign"
        message={`Are you sure you want to delete "${campaignToDelete?.title}"? All registered contestants and vote tallies for this campaign will be permanently removed.`}
        confirmText="Delete Campaign"
        onConfirm={confirmDeleteCampaign}
        onClose={() => {
          setDeleteCampaignConfirmOpen(false);
          setCampaignToDelete(null);
        }}
        isDestructive
      />

      {/* Delete Contestant Confirmation */}
      <ConfirmDialog
        isOpen={deleteContestantConfirmOpen}
        title="Delete Contestant"
        message={`Are you sure you want to remove "${contestantToDelete?.name}" from this voting campaign?`}
        confirmText="Remove Contestant"
        onConfirm={confirmDeleteContestant}
        onClose={() => {
          setDeleteContestantConfirmOpen(false);
          setContestantToDelete(null);
        }}
        isDestructive
      />
    </div>
  );
}
