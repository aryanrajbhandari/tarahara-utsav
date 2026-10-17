'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function SearchBox({ className = '' }: { className?: string }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [searchType, setSearchType] = useState<'all' | 'events' | 'venues' | 'shop'>('all');

  function handleSearch(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      if (searchType === 'events') router.push('/events');
      else if (searchType === 'venues') router.push('/hotels');
      else if (searchType === 'shop') router.push('/shop');
      else router.push('/events');
      return;
    }

    const params = new URLSearchParams();
    params.set('q', trimmed);

    if (searchType === 'venues') {
      router.push(`/hotels?${params.toString()}`);
    } else if (searchType === 'shop') {
      params.set('search', trimmed);
      router.push(`/shop?${params.toString()}`);
    } else {
      // default / events
      router.push(`/events?${params.toString()}`);
    }
  }

  return (
    <div className={`bg-[#0E0F12]/90 backdrop-blur-md border border-white/20 p-2 sm:p-2.5 rounded-xl shadow-2xl transition-all duration-300 hover:border-[#DFBF7A]/50 ${className}`}>
      {/* Category Tabs */}
      <div className="flex items-center gap-1 sm:gap-2 mb-2 px-1 sm:px-2 border-b border-white/10 pb-2 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
        <button
          type="button"
          onClick={() => setSearchType('all')}
          className={`shrink-0 text-[10px] sm:text-[11px] uppercase tracking-wider px-2 sm:px-2.5 py-1 rounded transition-colors ${
            searchType === 'all'
              ? 'text-[#C5A059] font-semibold border-b border-[#C5A059]'
              : 'text-white/60 hover:text-white'
          }`}
        >
          All Platform
        </button>
        <button
          type="button"
          onClick={() => setSearchType('events')}
          className={`shrink-0 text-[10px] sm:text-[11px] uppercase tracking-wider px-2 sm:px-2.5 py-1 rounded transition-colors ${
            searchType === 'events'
              ? 'text-[#C5A059] font-semibold border-b border-[#C5A059]'
              : 'text-white/60 hover:text-white'
          }`}
        >
          Events
        </button>
        <button
          type="button"
          onClick={() => setSearchType('venues')}
          className={`shrink-0 text-[10px] sm:text-[11px] uppercase tracking-wider px-2 sm:px-2.5 py-1 rounded transition-colors ${
            searchType === 'venues'
              ? 'text-[#C5A059] font-semibold border-b border-[#C5A059]'
              : 'text-white/60 hover:text-white'
          }`}
        >
          Party Palaces
        </button>
        <button
          type="button"
          onClick={() => setSearchType('shop')}
          className={`shrink-0 text-[10px] sm:text-[11px] uppercase tracking-wider px-2 sm:px-2.5 py-1 rounded transition-colors ${
            searchType === 'shop'
              ? 'text-[#C5A059] font-semibold border-b border-[#C5A059]'
              : 'text-white/60 hover:text-white'
          }`}
        >
          Shop
        </button>
      </div>

      {/* Main Search Input Form */}
      <form onSubmit={handleSearch} className="flex items-center gap-2 px-1 sm:px-2">
        <span className="text-white/40 text-xs sm:text-sm shrink-0">🔍</span>
        <input
          type="text"
          className="w-full bg-transparent text-white text-xs sm:text-sm placeholder-white/40 outline-none font-light py-1.5 sm:py-2 min-w-0"
          placeholder={
            searchType === 'venues'
              ? 'Search party palaces, banquet halls, lawn venues…'
              : searchType === 'shop'
              ? 'Search local products, crafts, teas…'
              : searchType === 'events'
              ? 'Search festivals, concerts, cultural gatherings…'
              : 'Search events, party palaces, voting campaigns, products…'
          }
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button
          type="submit"
          className="btn-resort-primary py-2 sm:py-2.5 px-3.5 sm:px-5 text-[10px] sm:text-[11px] shrink-0 font-medium tracking-wider"
        >
          Explore →
        </button>
      </form>
    </div>
  );
}
