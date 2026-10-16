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

  useEffect(() => {
    fetchCampaigns();
  }, [fetchCampaigns]);

  return (
    <div className="min-h-screen bg-[#FAF8F5]">
      {/* ── Editorial Hero ─────────────────────────────────────────────── */}
      <div className="bg-[#0E0F12] pt-32 pb-16 sm:pb-20 px-6 sm:px-8 border-b border-white/10 relative overflow-hidden">
        <div className="relative z-10 max-w-7xl mx-auto">
          <span className="text-[10px] sm:text-[11px] font-semibold tracking-[0.25em] uppercase text-[#DFBF7A] mb-3 block">
            Community Honors &amp; Awards
          </span>
          <h1 className="font-serif text-4xl sm:text-6xl font-light text-white leading-tight">
            Celebrate Regional Excellence
          </h1>
          <p className="text-white/60 text-sm sm:text-base font-light mt-3 max-w-2xl leading-relaxed">
            Support your favorite contestants, regional artists, and cultural ambassadors in our official festival voting campaigns.
          </p>
        </div>
      </div>

      {/* ── Campaigns Grid ──────────────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-6 sm:px-8 py-12 sm:py-16">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white border border-[#E6E1D8] h-80 rounded-[2px] animate-pulse" />
            ))}
          </div>
        ) : campaigns.length === 0 ? (
          <div className="text-center py-24 bg-white border border-[#E6E1D8] rounded-[2px]">
            <p className="font-serif text-3xl text-stone-400 font-light mb-2">No active voting campaigns</p>
            <p className="text-xs text-stone-500 font-light">Check back soon for new festival awards and talent ballots</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {campaigns.map((c, i) => (
              <motion.div
                key={c.id || c._id}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05, duration: 0.5 }}
              >
                <Link href={`/voting/${c.slug}`} className="block h-full group">
                  <article className="bg-white border border-[#E6E1D8] hover:border-[#C5A059]/60 transition-all duration-300 rounded-[2px] overflow-hidden flex flex-col h-full shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-[0_15px_30px_rgba(0,0,0,0.08)]">
                    <div className="aspect-[16/9] overflow-hidden relative bg-stone-900">
                      {c.cover_image ? (
                        <img
                          src={c.cover_image}
                          alt={c.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-4xl text-white/20">
                          🏆
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                      <div className="absolute top-3 left-3 flex gap-2">
                        <div className="bg-[#8A1F2D] text-white text-[9px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-[1px]">
                          Active Ballot
                        </div>
                        <div className="bg-[#0E0F12]/85 backdrop-blur-sm text-[#DFBF7A] border border-[#DFBF7A]/40 text-[9px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-[1px]">
                          {(c.price_per_vote ?? 10) > 0 ? `Rs. ${c.price_per_vote ?? 10} / vote` : 'Free Vote'}
                        </div>
                      </div>
                    </div>

                    <div className="p-6 flex-1 flex flex-col justify-between">
                      <div>
                        <span className="text-[10px] tracking-[0.2em] uppercase text-[#A07840] font-medium block mb-1">
                          Official Ballot
                        </span>
                        <h3 className="font-serif text-xl font-normal text-[#181716] group-hover:text-[#8A1F2D] transition-colors mb-2">
                          {c.title}
                        </h3>
                        <p className="text-stone-500 text-xs font-light line-clamp-2 leading-relaxed mb-4">
                          {c.description}
                        </p>
                      </div>

                      <div className="flex justify-between items-center text-xs border-t border-[#F0ECE4] pt-4 mt-auto">
                        <span className="text-[10px] uppercase tracking-wider text-stone-400 font-light">
                          Closes: {new Date(c.end_datetime).toLocaleDateString()}
                        </span>
                        <span className="text-[11px] font-semibold tracking-wider uppercase text-[#8A1F2D] flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                          <span>Contestants</span>
                          <span>→</span>
                        </span>
                      </div>
                    </div>
                  </article>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
