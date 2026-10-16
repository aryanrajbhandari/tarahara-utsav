'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { votingApi } from '@/lib/api';
import { useAuthStore } from '@/lib/stores';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import VotingSponsorBanner from '@/components/ads/VotingSponsorBanner';

interface VoteAllocation {
  id: string;
  platform_id: string;
  platform_name: string;
  platform_slug: string;
  allocated_votes: number;
  used_votes: number;
  remaining_votes: number;
}

function VotingCountdown({ start, end }: { start?: string; end?: string }) {
  const [status, setStatus] = useState<'upcoming' | 'active' | 'ended'>('active');
  const [left, setLeft] = useState({ d: 0, h: 0, m: 0, s: 0 });

  useEffect(() => {
    if (!end) return;
    const tick = () => {
      const now = Date.now();
      const startTime = start ? new Date(start).getTime() : 0;
      const endTime = new Date(end).getTime();

      if (startTime > now) {
        setStatus('upcoming');
        const diff = startTime - now;
        setLeft({
          d: Math.floor(diff / 86400000),
          h: Math.floor((diff % 86400000) / 3600000),
          m: Math.floor((diff % 3600000) / 60000),
          s: Math.floor((diff % 60000) / 1000),
        });
      } else if (endTime > now) {
        setStatus('active');
        const diff = endTime - now;
        setLeft({
          d: Math.floor(diff / 86400000),
          h: Math.floor((diff % 86400000) / 3600000),
          m: Math.floor((diff % 3600000) / 60000),
          s: Math.floor((diff % 60000) / 1000),
        });
      } else {
        setStatus('ended');
        setLeft({ d: 0, h: 0, m: 0, s: 0 });
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [start, end]);

  if (status === 'ended') {
    return (
      <div className="inline-flex items-center gap-2 bg-red-950/60 border border-red-500/40 text-red-200 text-xs px-4 py-1.5 rounded-full mt-3">
        <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
        <span className="font-semibold uppercase tracking-wider">Voting Concluded</span>
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-center mt-3">
      <span className="text-[10px] uppercase tracking-[0.2em] text-[#DFBF7A] mb-1.5 font-medium">
        {status === 'upcoming' ? '⏳ Voting Starts In' : '⏱️ Voting Closes In'}
      </span>
      <div className="flex gap-1.5 sm:gap-2 text-center">
        {[
          ['Days', left.d],
          ['Hours', left.h],
          ['Mins', left.m],
          ['Secs', left.s],
        ].map(([label, val]) => (
          <div
            key={label as string}
            className="bg-black/60 backdrop-blur border border-[#DFBF7A]/30 text-white rounded px-2.5 py-1 min-w-[46px]"
          >
            <p className="font-serif text-lg sm:text-xl font-light text-[#DFBF7A] leading-tight">
              {String(val).padStart(2, '0')}
            </p>
            <p className="text-[8px] uppercase tracking-[0.14em] text-white/50 mt-0.5">
              {label}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function CampaignDetailPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthenticated } = useAuthStore();
  const slug = params.slug as string;

  const [campaign, setCampaign] = useState<any>(null);
  const [contestants, setContestants] = useState<any[]>([]);
  const [allocations, setAllocations] = useState<VoteAllocation[]>([]);
  const [selectedAllocationId, setSelectedAllocationId] = useState<string>('');
  const [userHasFreeVote, setUserHasFreeVote] = useState<boolean>(true);
  const [loading, setLoading] = useState(true);

  // Paid Voting Modal State
  const [voteModalOpen, setVoteModalOpen] = useState(false);
  const [selectedContestant, setSelectedContestant] = useState<any | null>(null);
  const [voteQuantity, setVoteQuantity] = useState<number>(1);
  const [submittingVote, setSubmittingVote] = useState(false);

  const fetchCampaign = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await votingApi.get(slug);
      setCampaign(data.campaign);
      setContestants(data.contestants ?? []);
      const allocs: VoteAllocation[] = data.allocations ?? [];
      setAllocations(allocs);
      setUserHasFreeVote(data.user_has_free_vote ?? true);

      // Select allocation based on URL query param (?allocation=... or ?platform=...) or default to first
      if (allocs.length > 0) {
        const paramAlloc = searchParams.get('allocation');
        const paramPlat = searchParams.get('platform');
        const matched = allocs.find(
          (a) => a.id === paramAlloc || a.platform_slug === paramPlat
        );
        setSelectedAllocationId(matched ? matched.id : allocs[0].id);
      }
    } catch (e) {
      console.error(e);
      toast.error('Failed to load campaign');
    } finally {
      setLoading(false);
    }
  }, [slug, searchParams]);

  useEffect(() => {
    fetchCampaign();
  }, [fetchCampaign]);

  const openVoteModal = (contestant: any) => {
    if (!isAuthenticated) {
      toast.info('Please sign in to cast your official vote.');
      router.push('/login');
      return;
    }
    setSelectedContestant(contestant);
    setVoteQuantity(1);
    setVoteModalOpen(true);
  };

  const handleConfirmVote = async () => {
    if (!selectedContestant) return;
    const contestantId = selectedContestant.id || selectedContestant._id;
    setSubmittingVote(true);

    try {
      const { data } = await votingApi.castVote(contestantId, {
        quantity: voteQuantity,
        allocation_id: selectedAllocationId || undefined,
      });

      if (data.requires_payment) {
        toast.success('Vote initiated! Transferring to ConnectIPS checkout…');
        router.push(
          `/checkout?booking_id=${data.vote_id}&amount=${data.total_amount}&type=vote`
        );
        return;
      }

      // Optimistic update contestant tally for complimentary/free vote
      setContestants((prev) => {
        const updated = prev.map((c) => {
          const idStr = c.id || c._id;
          if (idStr === contestantId) {
            return { ...c, total_votes: data.new_total };
          }
          return c;
        });
        return updated.sort((a, b) => b.total_votes - a.total_votes);
      });

      // Refetch campaign to ensure quotas and contestant tallies stay in sync
      fetchCampaign();

      toast.success(data.message || 'Your vote has been officially recorded!');
      setVoteModalOpen(false);
      setSelectedContestant(null);
    } catch (error: any) {
      const detail = error.response?.data?.detail;
      const msg =
        typeof detail === 'string'
          ? detail
          : Array.isArray(detail)
          ? detail[0]?.msg
          : 'Failed to cast vote';
      toast.error(msg || 'Failed to cast vote');
    } finally {
      setSubmittingVote(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF8F5]">
        <div className="animate-pulse text-stone-400 font-serif text-2xl">
          Loading Ballot…
        </div>
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAF8F5] text-center px-6">
        <h1 className="text-3xl font-serif font-light text-stone-600 mb-4">
          Ballot Not Found
        </h1>
        <Link href="/voting" className="btn-resort-outline">
          Return to Voting
        </Link>
      </div>
    );
  }

  const activeAllocation = allocations.find((a) => a.id === selectedAllocationId);

  return (
    <div className="min-h-screen bg-[#FAF8F5]">
      {/* ── Editorial Header ─────────────────────────────────────────────── */}
      <div className="bg-[#0E0F12] pt-32 pb-16 px-6 sm:px-8 relative overflow-hidden border-b border-white/10">
        {campaign.cover_image && (
          <div className="absolute inset-0 opacity-20 pointer-events-none">
            <img
              src={campaign.cover_image}
              alt=""
              className="w-full h-full object-cover blur-sm"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0E0F12] to-transparent" />
          </div>
        )}
        <div className="max-w-5xl mx-auto relative z-10 text-center">
          <span className="text-[10px] sm:text-[11px] font-semibold tracking-[0.25em] uppercase text-[#DFBF7A] mb-2 block">
            Official Community Ballot
          </span>
          <div className="flex flex-wrap items-center justify-center gap-2 mb-3">
            <div className="inline-flex items-center gap-2 bg-[#DFBF7A]/15 border border-[#DFBF7A]/40 text-[#DFBF7A] text-xs font-semibold px-4 py-1.5 rounded-full">
              <span>✨ 1 Free Complimentary Vote Included</span>
              <span className="text-white/40">•</span>
              <span className="font-bold text-white">Rs. {campaign.price_per_vote ?? 10} / Extra Vote</span>
              <span className="text-[10px] text-white/60">• ConnectIPS Bank Transfer</span>
            </div>
          </div>
          {campaign.event_slug && (
            <div className="mb-3">
              <Link
                href={`/events/${campaign.event_slug}`}
                className="inline-flex items-center gap-1.5 text-xs text-white/70 hover:text-white px-3 py-1 border border-white/20 hover:border-[#C5A059] rounded-[1px] transition-colors"
              >
                <span>Part of Event:</span>
                <span className="text-[#C5A059] font-medium">
                  {campaign.event_title || 'View Event'}
                </span>
                <span>→</span>
              </Link>
            </div>
          )}
          <h1 className="font-serif text-3xl sm:text-5xl font-light text-white mb-3">
            {campaign.title}
          </h1>
          <p className="text-white/60 max-w-2xl mx-auto text-xs sm:text-sm font-light leading-relaxed">
            {campaign.description}
          </p>

          {/* Real Campaign Countdown Timer */}
          <VotingCountdown
            start={campaign.start_datetime}
            end={campaign.end_datetime}
          />

          {/* ── Partner Channel Selection (only displayed when multiple external channels exist) ── */}
          {allocations.length > 1 && (
            <div className="mt-8 pt-6 border-t border-white/10 max-w-4xl mx-auto text-left">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                <span className="text-[11px] uppercase tracking-wider text-white/70 font-semibold">
                  Select Voting Channel:
                </span>
                <span className="text-[10px] text-white/50">
                  Select your preferred authorized voting channel
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {allocations.map((alloc) => {
                  const isSelected = alloc.id === selectedAllocationId;
                  const isDepleted = alloc.remaining_votes <= 0;

                  return (
                    <button
                      key={alloc.id}
                      type="button"
                      onClick={() => !isDepleted && setSelectedAllocationId(alloc.id)}
                      disabled={isDepleted}
                      className={`p-3 rounded-lg border text-left transition-all ${
                        isSelected
                          ? 'bg-[#DFBF7A]/15 border-[#DFBF7A] text-white shadow-sm'
                          : isDepleted
                          ? 'bg-white/5 border-white/5 text-white/40 cursor-not-allowed'
                          : 'bg-white/5 border-white/10 hover:border-white/25 text-white/80'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-xs tracking-wide">
                          {alloc.platform_name}
                        </span>
                        {isSelected && (
                          <span className="text-[9px] bg-[#DFBF7A] text-stone-900 font-bold px-1.5 py-0.5 rounded">
                            ACTIVE
                          </span>
                        )}
                        {isDepleted && (
                          <span className="text-[9px] bg-red-900/60 text-red-200 px-1.5 py-0.5 rounded">
                            CLOSED
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Contestants Gallery ──────────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-6 sm:px-8 py-12 sm:py-16">
        {/* Title Sponsor Banner */}
        <VotingSponsorBanner />

        <div className="flex justify-between items-baseline pb-4 mb-8 border-b border-[#E6E1D8]">
          <h2 className="font-serif text-2xl sm:text-3xl font-light text-[#181716]">
            Official Nominees &amp; Contestants
          </h2>
          <span className="text-xs text-stone-500 font-light">
            {contestants.length} Contestants Enrolled
          </span>
        </div>

        {contestants.length === 0 ? (
          <div className="text-center py-24 bg-white border border-[#E6E1D8] rounded-[2px]">
            <p className="font-serif text-2xl text-stone-400 font-light mb-2">
              No contestants posted yet
            </p>
            <p className="text-xs text-stone-500 font-light">
              The ballot lineup will be published shortly
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            {contestants.map((c, idx) => (
              <motion.div
                key={c.id || c._id}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04, duration: 0.5 }}
                className="bg-white border border-[#E6E1D8] hover:border-[#C5A059]/60 transition-all rounded-[2px] overflow-hidden flex flex-col justify-between shadow-sm relative group"
              >
                {/* Rank Badge */}
                <div className="absolute top-3 left-3 bg-[#0E0F12]/80 backdrop-blur-sm text-[#C5A059] text-[10px] font-serif font-bold px-2 py-0.5 border border-white/10 rounded-[1px] z-10">
                  #{idx + 1}
                </div>

                <div className="aspect-[3/4] overflow-hidden bg-stone-900 relative">
                  {c.image ? (
                    <img
                      src={c.image}
                      alt={c.name}
                      className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-4xl text-white/20">
                      👤
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3 text-white">
                    <span className="font-serif text-lg font-medium leading-tight block">
                      {c.name}
                    </span>
                    <span className="text-[10px] text-white/70 uppercase tracking-wider block">
                      Candidate #{c.contestant_number}
                    </span>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between">
                  <p className="text-stone-500 text-xs font-light line-clamp-3 leading-relaxed mb-4">
                    {c.bio ||
                      'Representing artistic excellence in this seasonal community competition.'}
                  </p>

                  <div className="pt-3 border-t border-[#F0ECE4] flex items-center justify-between">
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-stone-400 block font-light">
                        Tally
                      </span>
                      <span className="font-serif text-lg font-semibold text-[#181716] block">
                        {c.total_votes || 0}{' '}
                        <span className="text-[10px] font-sans font-normal text-stone-400">
                          Votes
                        </span>
                      </span>
                      <span className="text-[10px] text-amber-700 font-medium block">
                        {userHasFreeVote
                          ? `1st Vote Free • Rs. ${campaign?.price_per_vote ?? 10}/extra`
                          : `Rs. ${campaign?.price_per_vote ?? 10} / vote`}
                      </span>
                    </div>

                    <button
                      onClick={() => openVoteModal(c)}
                      disabled={
                        activeAllocation && activeAllocation.remaining_votes <= 0
                      }
                      className="btn-resort-primary py-2 px-3 text-[10px] disabled:opacity-40"
                    >
                      {activeAllocation && activeAllocation.remaining_votes <= 0
                        ? 'Quota Full'
                        : 'Vote Now →'}
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* ── Paid Voting Checkout Modal ────────────────────────────────────── */}
      <AnimatePresence>
        {voteModalOpen && selectedContestant && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-stone-200"
            >
              {/* Modal Header */}
              <div className="bg-[#0E0F12] p-6 text-white relative">
                <button
                  type="button"
                  onClick={() => setVoteModalOpen(false)}
                  className="absolute top-4 right-4 text-white/50 hover:text-white text-xl w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/10 transition"
                >
                  ✕
                </button>
                <span className="text-[10px] uppercase tracking-[0.2em] font-semibold text-[#DFBF7A] block mb-1">
                  Official Community Ballot
                </span>
                <h3 className="font-serif text-2xl font-light">Cast Your Vote</h3>
                <p className="text-white/60 text-xs mt-1">
                  Supporting candidate <span className="text-[#DFBF7A] font-medium">{selectedContestant.name}</span> (#{selectedContestant.contestant_number})
                </p>
              </div>

              {/* Modal Body */}
              <div className="p-6 space-y-5">
                {/* Candidate Snippet */}
                <div className="flex items-center gap-4 p-3 bg-stone-50 rounded-xl border border-stone-200">
                  <div className="w-14 h-14 rounded-lg bg-stone-900 overflow-hidden shrink-0 border border-stone-200">
                    {selectedContestant.image ? (
                      <img src={selectedContestant.image} alt={selectedContestant.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xl text-white/40">👤</div>
                    )}
                  </div>
                  <div>
                    <h4 className="font-serif text-lg font-semibold text-stone-900 leading-tight">
                      {selectedContestant.name}
                    </h4>
                    <p className="text-xs text-stone-500 font-mono">
                      Candidate #{selectedContestant.contestant_number} • Current Tally: {selectedContestant.total_votes || 0} votes
                    </p>
                    <p className="text-xs text-[#8A1F2D] font-medium mt-0.5">
                      {userHasFreeVote
                        ? `1 Complimentary Free Vote Included • Extra: Rs. ${campaign?.price_per_vote ?? 10}/vote`
                        : `Price: Rs. ${campaign?.price_per_vote ?? 10} per vote`}
                    </p>
                  </div>
                </div>

                {/* Vote Quantity Selector */}
                <div>
                  <div className="flex justify-between items-baseline mb-2">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-stone-600">
                      Select Number of Votes
                    </label>
                    <span className="text-[11px] text-stone-400">
                      No daily limit • Vote multiple times
                    </span>
                  </div>

                  {/* Preset Pills */}
                  <div className="grid grid-cols-6 gap-1.5 mb-2.5">
                    {[1, 5, 10, 25, 50, 100].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setVoteQuantity(num)}
                        className={`py-2 text-xs font-semibold rounded-lg border transition ${
                          voteQuantity === num
                            ? 'bg-[#0E0F12] text-[#DFBF7A] border-[#0E0F12] shadow-sm'
                            : 'bg-stone-50 hover:bg-stone-100 text-stone-700 border-stone-200'
                        }`}
                      >
                        +{num}
                      </button>
                    ))}
                  </div>

                  {/* Custom Quantity Input */}
                  <div className="relative">
                    <input
                      type="number"
                      min="1"
                      max="1000"
                      value={voteQuantity}
                      onChange={(e) => setVoteQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                      className="w-full border border-stone-200 rounded-xl px-4 py-2.5 text-sm font-semibold text-stone-900 outline-none focus:border-amber-400 transition"
                      placeholder="Custom vote count..."
                    />
                    <span className="absolute right-4 top-2.5 text-xs text-stone-400 font-medium">
                      Votes
                    </span>
                  </div>
                </div>

                {/* Pricing & ConnectIPS Summary */}
                {(() => {
                  const unitPrice = Number(campaign?.price_per_vote ?? 10);
                  const freeVotes = userHasFreeVote ? 1 : 0;
                  const paidVotes = Math.max(0, voteQuantity - freeVotes);
                  const totalPayable = paidVotes * unitPrice;

                  return (
                    <>
                      {totalPayable > 0 ? (
                        <>
                          <div className="bg-[#FAF8F5] border border-[#E6E1D8] p-4 rounded-xl space-y-2">
                            {userHasFreeVote && (
                              <div className="flex justify-between text-xs text-emerald-700 pb-1.5 border-b border-[#E6E1D8]">
                                <span className="flex items-center gap-1.5 font-medium">
                                  <span>✨</span> 1 Complimentary Vote Included
                                </span>
                                <span className="font-mono font-semibold uppercase">Free</span>
                              </div>
                            )}
                            <div className="flex justify-between text-xs text-stone-600">
                              <span>
                                {userHasFreeVote
                                  ? `Additional Paid Votes (${paidVotes} × Rs. ${unitPrice})`
                                  : `Vote Calculation (${paidVotes} × Rs. ${unitPrice})`}
                              </span>
                              <span className="font-mono">Rs. {totalPayable.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between items-baseline pt-2 border-t border-[#E6E1D8]">
                              <span className="text-xs font-semibold uppercase tracking-wider text-stone-900">
                                Total Payable ({voteQuantity} {voteQuantity === 1 ? 'Vote' : 'Votes'})
                              </span>
                              <span className="font-serif text-2xl font-bold text-[#8A1F2D]">
                                Rs. {totalPayable.toLocaleString()}
                              </span>
                            </div>
                          </div>

                          {/* Gateway Assurance Note */}
                          <div className="flex items-start gap-3 p-3 bg-amber-50/70 border border-amber-200/60 rounded-xl text-xs text-amber-900">
                            <span className="text-lg">🏛️</span>
                            <div>
                              <p className="font-semibold text-stone-900">Direct Bank Settlement via ConnectIPS</p>
                              <p className="text-[11px] text-stone-600 leading-relaxed mt-0.5">
                                Payment processed securely through authorized Nepali banking accounts via ConnectIPS.
                              </p>
                            </div>
                          </div>
                        </>
                      ) : (
                        <div className="p-4 bg-emerald-50 border border-emerald-200/80 rounded-xl flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2 text-emerald-800">
                            <span className="text-base">✨</span>
                            <div>
                              <p className="font-semibold text-stone-900">1 Complimentary Community Vote</p>
                              <p className="text-[11px] text-stone-500">Every community member receives 1 free vote in this competition</p>
                            </div>
                          </div>
                          <span className="font-semibold text-emerald-700 uppercase tracking-wider font-mono">Free</span>
                        </div>
                      )}

                      {/* Modal Footer Actions */}
                      <div className="flex gap-3 pt-2">
                        <button
                          type="button"
                          onClick={() => setVoteModalOpen(false)}
                          className="flex-1 py-3 border border-stone-200 hover:bg-stone-50 rounded-xl text-xs font-semibold text-stone-700 transition"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleConfirmVote}
                          disabled={submittingVote || voteQuantity < 1}
                          className="flex-[2] btn-resort-primary py-3 rounded-xl text-xs font-semibold text-center disabled:opacity-40 transition shadow-md"
                        >
                          {submittingVote
                            ? 'Processing…'
                            : totalPayable > 0
                            ? `Pay Rs. ${totalPayable.toLocaleString()} for ${voteQuantity} Votes via ConnectIPS →`
                            : `Cast 1 Free Vote →`}
                        </button>
                      </div>
                    </>
                  );
                })()}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
