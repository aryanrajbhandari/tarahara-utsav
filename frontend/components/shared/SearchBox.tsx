'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function SearchBox() {
  const router = useRouter();
  const [dest,   setDest]   = useState('');
  const [checkIn,  setIn]   = useState('');
  const [checkOut, setOut]  = useState('');
  const [guests, setGuests] = useState('2');

  function handleSearch() {
    const params = new URLSearchParams();
    if (dest)     params.set('q',        dest);
    if (checkIn)  params.set('check_in', checkIn);
    if (checkOut) params.set('check_out', checkOut);
    if (guests)   params.set('guests',   guests);
    router.push(`/hotels?${params.toString()}`);
  }

  const inputClass =
    'bg-transparent border-none outline-none text-white text-sm placeholder-white/35 w-full font-sans';

  return (
    <div className="bg-white/5 backdrop-blur border border-amber-400/20 rounded-2xl p-3.5 sm:px-4 sm:py-3 max-w-3xl mx-auto grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center sm:gap-0">

      {/* Destination */}
      <div className="flex flex-col col-span-2 sm:col-span-1 sm:flex-1 px-3 py-2 sm:px-3 sm:py-1 border border-white/10 rounded-xl sm:border-none sm:rounded-none bg-white/[0.02] sm:bg-transparent">
        <label className="text-[9px] sm:text-[10px] font-semibold tracking-[1.5px] uppercase text-amber-400 mb-0.5 sm:mb-1">
          Destination
        </label>
        <input
          className={inputClass}
          placeholder="Where to?"
          value={dest}
          onChange={(e) => setDest(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
        />
      </div>

      <div className="w-px h-9 bg-amber-400/15 mx-1 hidden sm:block" />

      {/* Check-in */}
      <div className="flex flex-col col-span-1 sm:flex-1 px-3 py-2 sm:px-3 sm:py-1 border border-white/10 rounded-xl sm:border-none sm:rounded-none bg-white/[0.02] sm:bg-transparent">
        <label className="text-[9px] sm:text-[10px] font-semibold tracking-[1.5px] uppercase text-amber-400 mb-0.5 sm:mb-1">
          Check-in
        </label>
        <input
          type="date"
          className={inputClass}
          value={checkIn}
          onChange={(e) => setIn(e.target.value)}
          style={{ colorScheme: 'dark' }}
        />
      </div>

      <div className="w-px h-9 bg-amber-400/15 mx-1 hidden sm:block" />

      {/* Check-out */}
      <div className="flex flex-col col-span-1 sm:flex-1 px-3 py-2 sm:px-3 sm:py-1 border border-white/10 rounded-xl sm:border-none sm:rounded-none bg-white/[0.02] sm:bg-transparent">
        <label className="text-[9px] sm:text-[10px] font-semibold tracking-[1.5px] uppercase text-amber-400 mb-0.5 sm:mb-1">
          Check-out
        </label>
        <input
          type="date"
          className={inputClass}
          value={checkOut}
          onChange={(e) => setOut(e.target.value)}
          style={{ colorScheme: 'dark' }}
        />
      </div>

      <div className="w-px h-9 bg-amber-400/15 mx-1 hidden sm:block" />

      {/* Guests */}
      <div className="flex flex-col col-span-2 sm:col-span-none px-3 py-2 sm:px-3 sm:py-1 border border-white/10 rounded-xl sm:border-none sm:rounded-none bg-white/[0.02] sm:bg-transparent">
        <label className="text-[9px] sm:text-[10px] font-semibold tracking-[1.5px] uppercase text-amber-400 mb-0.5 sm:mb-1">
          Guests
        </label>
        <select
          className="bg-transparent border-none outline-none text-white text-sm font-sans cursor-pointer py-0.5"
          value={guests}
          onChange={(e) => setGuests(e.target.value)}
          style={{ colorScheme: 'dark' }}
        >
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <option key={n} value={n} className="bg-stone-900">
              {n} {n === 1 ? 'guest' : 'guests'}
            </option>
          ))}
        </select>
      </div>

      {/* Search btn */}
      <div className="col-span-2 sm:col-span-none flex items-end mt-1 sm:mt-0">
        <button
          onClick={handleSearch}
          className="w-full bg-amber-400 text-stone-900 font-semibold text-sm px-4 py-3 sm:px-5 sm:py-2.5 rounded-xl hover:bg-amber-300 transition-colors shrink-0 flex items-center justify-center gap-2"
        >
          🔍 Search
        </button>
      </div>
    </div>
  );
}
