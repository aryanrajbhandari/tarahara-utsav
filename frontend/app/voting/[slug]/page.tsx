'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { votingApi } from '@/lib/api';
import { useAuthStore } from '@/lib/stores';
import { motion } from 'framer-motion';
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
  const [loading, setLoading] = useState(true);
  const [votingId, setVotingId] = useState<string | null>(null);

  const fetchCampaign = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await votingApi.get(slug);
      setCampaign(data.campaign);
      setContestants(data.contestants ?? []);
      const allocs: VoteAllocation[] = data.allocations ?? [];
      setAllocations(allocs);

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

  const handleVote = async (contestantId: string) => {
    if (!isAuthenticated) {
      toast.info('Please sign in to cast your official vote.');
      router.push('/login');
      return;
    }

    try {
      setVotingId(contestantId);
      const { data } = await votingApi.castVote(
        contestantId,
        selectedAllocationId || undefined
      );

      // Optimistic update contestant tally
      setContestants((prev) => {
        const updated = prev.map((c) => {
          const idStr = c.id || c._id;
          if (idStr === contestantId) {
            return { ...c, total_votes: data.new_total };
          }
          return c;
        });
        return updated.sort((a, b) => b.total_votes - a.total_votes); // re-rank
      });

      // Update allocation quota counters in UI
      if (selectedAllocationId) {
        setAllocations((prev) =>
          prev.map((a) =>
            a.id === selectedAllocationId
              ? {
                  ...a,
                  used_votes: a.used_votes + 1,
                  remaining_votes: Math.max(0, a.remaining_votes - 1),
                }
              : a
          )
        );
      }

      toast.success(data.message || 'Your vote has been officially recorded!');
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
      setVotingId(null);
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

          {/* ── Platform Allocation Quotas ── */}
          {allocations.length > 0 && (
            <div className="mt-8 pt-6 border-t border-white/10 max-w-4xl mx-auto text-left">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                <span className="text-[11px] uppercase tracking-wider text-white/70 font-semibold">
                  Multi-Platform Voting Allocations:
                </span>
                {allocations.length > 1 && (
                  <span className="text-[10px] text-white/50">
                    Select a platform channel to cast your ballot
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {allocations.map((alloc) => {
                  const isSelected = alloc.id === selectedAllocationId;
                  const pct =
                    alloc.allocated_votes > 0
                      ? Math.round((alloc.used_votes / alloc.allocated_votes) * 100)
                      : 0;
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
                      <div className="flex items-center justify-between mb-1.5">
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
                            EXHAUSTED
                          </span>
                        )}
                      </div>

                      <div className="flex justify-between text-[11px] text-white/60 mb-1.5">
                        <span>
                          Used: <strong className="text-white">{alloc.used_votes}</strong> /{' '}
                          {alloc.allocated_votes}
                        </span>
                        <span className="font-mono text-[#DFBF7A]">
                          {alloc.remaining_votes} left
                        </span>
                      </div>

                      <div className="w-full bg-white/10 h-1.5 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isDepleted
                              ? 'bg-red-500'
                              : isSelected
                              ? 'bg-[#DFBF7A]'
                              : 'bg-white/40'
                          }`}
                          style={{ width: `${Math.min(100, pct)}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              {activeAllocation && (
                <p className="text-[11px] text-white/60 mt-3 text-center">
                  Casting ballot via{' '}
                  <strong className="text-[#DFBF7A]">{activeAllocation.platform_name}</strong>{' '}
                  channel ({activeAllocation.remaining_votes} votes capacity remaining).
                </p>
              )}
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
                      <span className="font-serif text-lg font-semibold text-[#181716]">
                        {c.total_votes || 0}{' '}
                        <span className="text-[10px] font-sans font-normal text-stone-400">
                          Votes
                        </span>
                      </span>
                    </div>

                    <button
                      onClick={() => handleVote(c.id || c._id)}
                      disabled={
                        votingId === (c.id || c._id) ||
                        (activeAllocation && activeAllocation.remaining_votes <= 0)
                      }
                      className="btn-resort-primary py-2 px-3 text-[10px] disabled:opacity-40"
                    >
                      {votingId === (c.id || c._id)
                        ? 'Voting…'
                        : activeAllocation && activeAllocation.remaining_votes <= 0
                        ? 'Quota Full'
                        : 'Cast Vote →'}
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
