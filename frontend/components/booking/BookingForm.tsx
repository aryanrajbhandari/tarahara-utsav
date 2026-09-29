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
    <div className="bg-white border border-[#E6E1D8] p-6 sm:p-8 rounded-[2px] sticky top-28 shadow-editorial">
      <div className="border-b border-[#F0ECE4] pb-4 mb-6">
        <span className="text-[10px] uppercase tracking-[0.25em] font-medium text-[#A07840] block mb-1">
          Venue Booking
        </span>
        <h3 className="font-serif text-2xl font-light text-[#181716]">
          Reserve This Venue
        </h3>
      </div>

      <div className="space-y-4 mb-6">
        <div>
          <label className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#726D64] block mb-1.5">
            Event Start Date
          </label>
          <input
            type="date"
            value={checkIn}
            onChange={(e) => setCheckIn(e.target.value)}
            min={new Date().toISOString().split('T')[0]}
            className="w-full border border-[#E6E1D8] rounded-[2px] px-3.5 py-2.5 text-xs text-[#181716] outline-none focus:border-[#C5A059] transition bg-[#FAF8F5]/50"
          />
        </div>

        <div>
          <label className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#726D64] block mb-1.5">
            Event End Date
          </label>
          <input
            type="date"
            value={checkOut}
            onChange={(e) => setCheckOut(e.target.value)}
            min={checkIn || new Date().toISOString().split('T')[0]}
            className="w-full border border-[#E6E1D8] rounded-[2px] px-3.5 py-2.5 text-xs text-[#181716] outline-none focus:border-[#C5A059] transition bg-[#FAF8F5]/50"
          />
        </div>

        <div>
          <label className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#726D64] block mb-1.5">
            Expected Attendees
          </label>
          <select
            value={guests}
            onChange={(e) => setGuests(Number(e.target.value))}
            className="w-full border border-[#E6E1D8] rounded-[2px] px-3.5 py-2.5 text-xs text-[#181716] outline-none focus:border-[#C5A059] transition bg-[#FAF8F5]/50 cursor-pointer"
          >
            {[50, 100, 200, 300, 500, 800, 1000].map((n) => (
              <option key={n} value={n}>
                {n} Guests / Attendees
              </option>
            ))}
          </select>
        </div>
      </div>

      <button
        onClick={checkAvailability}
        className="w-full border border-[#181716]/30 hover:border-[#181716] text-[#181716] font-medium py-3 rounded-[2px] text-xs uppercase tracking-[0.14em] transition mb-4 bg-transparent"
      >
        Check Available Halls &amp; Lawns
      </button>

      {/* Selected Hall / Space Summary */}
      {selRoom && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-[#FAF8F5] border border-[#E6E1D8] rounded-[2px] p-4 text-xs mb-6 space-y-2"
        >
          <div className="flex justify-between items-baseline">
            <span className="text-stone-500 uppercase tracking-wider text-[10px]">Selected Space</span>
            <span className="font-serif font-medium text-sm text-[#181716]">{selRoom.name}</span>
          </div>

          {nights > 0 ? (
            <>
              <div className="flex justify-between text-stone-500">
                <span>
                  Rs. {selRoom.base_price.toLocaleString()} × {nights} {nights === 1 ? 'day' : 'days'}
                </span>
                <span>Rs. {(selRoom.base_price * nights).toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-baseline font-semibold pt-2 border-t border-[#E6E1D8] text-[#181716]">
                <span className="uppercase tracking-wider text-[10px]">Total Booking Estimate</span>
                <span className="font-serif text-base text-[#8A1F2D]">
                  Rs. {(selRoom.base_price * nights).toLocaleString()}
                </span>
              </div>
            </>
          ) : (
            <p className="text-stone-400 text-[11px] italic">
              Please choose end date to calculate total reservation rate.
            </p>
          )}
        </motion.div>
      )}

      {/* Primary Reserve CTA */}
      <button
        onClick={handleBook}
        disabled={booking || !selRoom}
        className="w-full btn-resort-primary py-3.5 text-xs text-center disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {booking
          ? 'Preparing Booking…'
          : selRoom
          ? `Reserve ${selRoom.name} →`
          : 'Select a Hall or Space Below'}
      </button>

      <p className="text-[10px] text-stone-400 text-center uppercase tracking-widest mt-4 font-light">
        Direct booking mediated securely by Tarahara Utsav
      </p>
    </div>
  );
}
