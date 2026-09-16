'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { votingApi } from '@/lib/api';
import { useAuthStore } from '@/lib/stores';
import { motion } from 'framer-motion';
import { toast } from 'sonner';

export default function CampaignDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { isAuthenticated } = useAuthStore();
  const slug = params.slug as string;

  const [campaign, setCampaign] = useState<any>(null);
  const [contestants, setContestants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [votingId, setVotingId] = useState<string | null>(null);

  const fetchCampaign = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await votingApi.get(slug);
      setCampaign(data.campaign);
      setContestants(data.contestants ?? []);
    } catch (e) {
      console.error(e);
      toast.error('Failed to load campaign');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => { fetchCampaign(); }, [fetchCampaign]);

  const handleVote = async (contestantId: string) => {
    if (!isAuthenticated) {
      toast.info('Please log in to vote for contestants.');
      router.push('/login');
      return;
    }

    try {
      setVotingId(contestantId);
      const { data } = await votingApi.castVote(contestantId, 1);
      
      // Optimistic update
      setContestants(prev => {
        const updated = prev.map(c => {
          const idStr = c.id || c._id;
          if (idStr === contestantId) {
            return { ...c, total_votes: data.new_total };
          }
          return c;
        });
        return updated.sort((a, b) => b.total_votes - a.total_votes); // re-rank
      });
      
      toast.success(data.message || 'Vote cast successfully!');
    } catch (error: any) {
      const detail = error.response?.data?.detail;
      const msg = typeof detail === 'string' ? detail : (Array.isArray(detail) ? detail[0]?.msg : 'Failed to cast vote');
      toast.error(msg || 'Failed to cast vote');
    } finally {
      setVotingId(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50">
        <h1 className="text-2xl font-serif text-stone-500">Campaign not found</h1>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="bg-stone-900 pt-20 pb-12 px-6 relative overflow-hidden">
        {campaign.cover_image && (
           <div className="absolute inset-0 opacity-20 pointer-events-none">
             <img src={campaign.cover_image} alt="Cover" className="w-full h-full object-cover blur-sm" />
             <div className="absolute inset-0 bg-gradient-to-t from-stone-900 to-transparent"></div>
           </div>
        )}
        <div className="max-w-7xl mx-auto relative z-10 text-center">
          <p className="text-[11px] font-semibold tracking-[3px] uppercase text-amber-400 mb-2">Voting Campaign</p>
          {campaign.event_slug && (
            <div className="mb-3">
              <Link
                href={`/events/${campaign.event_slug}`}
                className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-amber-300 text-xs px-3.5 py-1.5 rounded-full backdrop-blur-sm transition-all border border-amber-400/20"
              >
                <span>🎟 Part of Event:</span>
                <span className="font-semibold">{campaign.event_title || 'View Event'}</span>
                <span>→</span>
              </Link>
            </div>
          )}
          <h1 className="font-serif text-4xl md:text-5xl font-light text-white mb-4">{campaign.title}</h1>
          <p className="text-white/60 max-w-2xl mx-auto">{campaign.description}</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-12">
        <div className="flex justify-between items-center mb-8">
          <h2 className="font-serif text-2xl text-stone-800">Contestants</h2>
          <p className="text-sm text-stone-500">Total: {contestants.length}</p>
        </div>

        {contestants.length === 0 ? (
          <div className="text-center py-20 text-stone-400">
            <p className="text-xl font-serif mb-2">No contestants added yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {contestants.map((c, idx) => (
              <motion.div key={c.id || c._id} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.05 }}>
                <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden hover:shadow-lg transition-all flex flex-col h-full relative group">
                  
                  {/* Rank Badge */}
                  <div className="absolute top-4 left-4 bg-stone-900/80 backdrop-blur text-amber-400 w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm z-10 border border-stone-700/50">
                    #{idx + 1}
                  </div>

                  <div className="h-64 overflow-hidden relative bg-stone-100">
                    {c.image ? (
                      <img src={c.image} alt={c.name} className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-4xl opacity-20">👤</div>
                    )}
                  </div>
                  
                  <div className="p-5 flex flex-col flex-1">
                    <div className="flex justify-between items-start mb-1">
                      <h3 className="font-serif text-xl font-medium text-stone-900">{c.name}</h3>
                      <span className="text-xs font-mono text-stone-400 bg-stone-100 px-2 py-1 rounded">No. {c.contestant_number}</span>
                    </div>
                    {c.bio && (
                      <p className="text-sm text-stone-500 line-clamp-2 mt-2">{c.bio}</p>
                    )}

                    <div className="mt-auto pt-6">
                      <div className="flex justify-between items-center mb-3">
                        <span className="text-xs uppercase tracking-wider font-semibold text-stone-400">Total Votes</span>
                        <span className="font-serif text-2xl font-medium text-amber-600">{c.total_votes}</span>
                      </div>
                      
                      <button
                        onClick={() => handleVote(c.id || c._id)}
                        disabled={votingId === (c.id || c._id)}
                        className="w-full py-3 bg-stone-900 text-white rounded-xl font-medium tracking-wide hover:bg-stone-800 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {votingId === (c.id || c._id) ? (
                          <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                        ) : (
                          'VOTE NOW'
                        )}
                      </button>
                    </div>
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
