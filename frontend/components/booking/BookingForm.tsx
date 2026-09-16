'use client';

import { motion } from 'framer-motion';

interface Room {
  id: string;
  name: string;
  base_price: number;
}

interface BookingFormProps {
  checkIn: string;
  setCheckIn: (val: string) => void;
  checkOut: string;
  setCheckOut: (val: string) => void;
  guests: number;
  setGuests: (val: number) => void;
  checkAvailability: () => void;
  selRoom: Room | null;
  nights: number;
  handleBook: () => void;
  booking: boolean;
}

export default function BookingForm({
  checkIn,
  setCheckIn,
  checkOut,
  setCheckOut,
  guests,
  setGuests,
  checkAvailability,
  selRoom,
  nights,
  handleBook,
  booking,
}: BookingFormProps) {
  return (
    <div className="bg-white border border-stone-200 rounded-3xl p-6 sticky top-20 shadow-card">
      <p className="font-serif text-xl mb-5 font-light">Reserve a room</p>

      <div className="space-y-3 mb-4">
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Check-in</label>
          <input
            type="date"
            value={checkIn}
            onChange={(e) => setCheckIn(e.target.value)}
            min={new Date().toISOString().split('T')[0]}
            className="w-full border border-stone-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-amber-400 transition"
          />
        </div>
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Check-out</label>
          <input
            type="date"
            value={checkOut}
            onChange={(e) => setCheckOut(e.target.value)}
            min={checkIn || new Date().toISOString().split('T')[0]}
            className="w-full border border-stone-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-amber-400 transition"
          />
        </div>
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Guests</label>
          <select
            value={guests}
            onChange={(e) => setGuests(Number(e.target.value))}
            className="w-full border border-stone-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-amber-400 transition bg-white"
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? 'guest' : 'guests'}
              </option>
            ))}
          </select>
        </div>
      </div>

      <button
        onClick={checkAvailability}
        className="w-full border border-stone-300 text-stone-700 font-medium py-2.5 rounded-xl text-sm hover:bg-stone-50 transition mb-3"
      >
        Check availability
      </button>

      {selRoom && nights > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="bg-stone-50 rounded-xl p-4 text-sm mb-4 space-y-1.5"
        >
          <div className="flex justify-between">
            <span className="text-stone-500">{selRoom.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-500">
              Rs. {selRoom.base_price} × {nights} {nights === 1 ? 'night' : 'nights'}
            </span>
            <span>Rs. {selRoom.base_price * nights}</span>
          </div>
          <div className="flex justify-between font-semibold pt-1.5 border-t border-stone-200 mt-1.5">
            <span>Total</span>
            <span>Rs. {selRoom.base_price * nights}</span>
          </div>
        </motion.div>
      )}

      <button
        onClick={handleBook}
        disabled={booking || !selRoom}
        className="w-full bg-stone-900 text-amber-400 font-semibold py-3.5 rounded-xl border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {booking ? 'Booking…' : selRoom ? `Reserve ${selRoom.name}` : 'Select a room above'}
      </button>
      <p className="text-[11px] text-stone-400 text-center mt-3">No charge until confirmed</p>
    </div>
  );
}
