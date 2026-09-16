'use client';

import { useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { votingApi } from '@/lib/api';
import Link from 'next/link';

export default function VotingCampaignsPage() {
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchCampaigns = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await votingApi.list({ is_active: true });
      setCampaigns(data ?? []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchCampaigns(); }, [fetchCampaigns]);

  return (
    <>
      <div className="bg-stone-900 pt-20 pb-10 px-6">
        <div className="max-w-7xl mx-auto">
          <p className="text-[11px] font-semibold tracking-[3px] uppercase text-amber-400 mb-3">Community Voting</p>
          <h1 className="font-serif text-5xl font-light text-white">Have your say</h1>
          <p className="text-white/40 text-sm mt-2">Support your favorite contestants in ongoing campaigns</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-10 min-h-[50vh]">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map(i => (
              <div key={i} className="bg-stone-100 rounded-xl h-64 animate-pulse"></div>
            ))}
          </div>
        ) : campaigns.length === 0 ? (
          <div className="text-center py-20 text-stone-400">
            <p className="text-4xl mb-4">🏆</p>
            <p className="font-serif text-lg">No active campaigns</p>
            <p className="text-sm mt-1">Check back later for new voting events</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {campaigns.map((c, i) => (
              <motion.div key={c.id || c._id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <Link href={`/voting/${c.slug}`}>
                  <div className="group rounded-2xl border border-stone-200 overflow-hidden hover:border-amber-400 hover:shadow-xl transition-all cursor-pointer bg-white flex flex-col h-full">
                    {c.cover_image ? (
                      <div className="h-48 overflow-hidden relative">
                        <img src={c.cover_image} alt={c.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
                      </div>
                    ) : (
                      <div className="h-48 bg-stone-100 flex items-center justify-center relative overflow-hidden">
                        <span className="text-5xl opacity-20">🗳️</span>
                      </div>
                    )}
                    <div className="p-6 flex-1 flex flex-col">
                      <div className="flex justify-between items-start mb-2">
                        <h3 className="font-serif text-xl font-medium text-stone-900 line-clamp-1">{c.title}</h3>
                      </div>
                      <p className="text-sm text-stone-500 line-clamp-2 mb-4 flex-1">{c.description}</p>
                      
                      <div className="flex justify-between items-center text-xs border-t pt-4 mt-auto">
                        <span className="text-stone-400 uppercase tracking-wider font-semibold">Ends: {new Date(c.end_datetime).toLocaleDateString()}</span>
                        <span className="text-amber-600 font-medium group-hover:underline">View Contestants →</span>
                      </div>
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
