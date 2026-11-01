'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function SearchBox({ className = '' }: { className?: string }) {
  const router = useRouter();
  const [query, setQuery] = useState('');

  function handleSearch(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      router.push('/events');
      return;
    }

    const params = new URLSearchParams();
    params.set('q', trimmed);
    router.push(`/events?${params.toString()}`);
  }

  return (
    <div className={`bg-[#0E0F12]/90 backdrop-blur-md border border-white/20 p-2 sm:p-2.5 rounded-xl shadow-2xl transition-all duration-300 hover:border-[#DFBF7A]/50 ${className}`}>
      {/* Simple Single Search Bar */}
      <form onSubmit={handleSearch} className="flex items-center gap-2 sm:gap-3 px-1 sm:px-2">
        <span className="text-white/50 text-sm sm:text-base shrink-0 select-none">🔍</span>
        <input
          type="text"
          className="w-full bg-transparent text-white text-xs sm:text-sm placeholder-white/40 outline-none font-light py-2 sm:py-2.5 min-w-0"
          placeholder="Search events, party palaces, products..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button
          type="submit"
          className="btn-resort-primary py-2 sm:py-2.5 px-4 sm:px-6 text-[10px] sm:text-[11px] shrink-0 font-medium tracking-wider uppercase"
        >
          Explore →
        </button>
      </form>
    </div>
  );
}

