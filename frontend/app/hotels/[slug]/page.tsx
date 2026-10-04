'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { hotelsApi, bookingsApi } from '@/lib/api';
import { useAuthStore } from '@/lib/stores';
import type { Hotel, Room } from '@/types';
import BookingForm from '@/components/booking/BookingForm';
import ReviewSection from '@/components/shared/ReviewSection';
import PartyPalaceVendors from '@/components/ads/PartyPalaceVendors';
import Link from 'next/link';

export default function PartyPalaceDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { isAuthenticated } = useAuthStore();

  const [hotel, setHotel] = useState<Hotel | null>(null);
  const [loading, setLoading] = useState(true);
  const [selRoom, setSelRoom] = useState<Room | null>(null);
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guests, setGuests] = useState(100);
  const [booking, setBooking] = useState(false);
  const [activeImg, setActiveImg] = useState(0);
  const [available, setAvailable] = useState<Room[]>([]);
  const [checked, setChecked] = useState(false);
  const [disabled, setDisabled] = useState(false);

  useEffect(() => {
    hotelsApi
      .get(slug)
      .then((r) => {
        setHotel(r.data);
        setAvailable(r.data.rooms ?? []);
      })
      .catch((e: any) => {
        if (e?.response?.status === 400) {
          setDisabled(true);
        } else {
          toast.error('Venue not found');
        }
      })
      .finally(() => setLoading(false));
  }, [slug]);

  async function checkAvailability() {
    if (!checkIn || !checkOut) return toast.error('Please select both start and end dates');
    if (checkOut <= checkIn) return toast.error('End date must follow start date');
    const hotelId = hotel?.id || (hotel as any)?._id;
    if (!hotelId) return toast.error('Venue identification missing');
    try {
      const r = await hotelsApi.availability(hotelId, { check_in: checkIn, check_out: checkOut, guests });
      setAvailable(r.data.available_rooms);
      setChecked(true);
      if (r.data.available_rooms.length === 0) {
        toast.info('No banquet halls or event spaces available for your selected dates.');
      } else {
        toast.success(`${r.data.available_rooms.length} venue spaces available!`);
      }
    } catch {
      toast.error('Could not verify venue availability at this time');
    }
  }

  async function handleBook() {
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    if (!selRoom) return toast.error('Please select a hall or celebration space from the rate table');
    if (!checkIn || !checkOut) return toast.error('Please select event start and end dates');
    const roomId = selRoom.id || (selRoom as any)._id;
    if (!roomId) return toast.error('Hall selection missing');
    setBooking(true);
    try {
      const r = await bookingsApi.create({ room_id: roomId, check_in: checkIn, check_out: checkOut, guests });
      const bookingId = r.data.id || r.data._id;
      toast.success('Reservation prepared. Transferring to secure payment…');
      router.push(`/checkout?booking_id=${bookingId}&amount=${r.data.total_price}&type=booking`);
    } catch (e: any) {
      toast.error(e?.response?.data?.detail ?? 'Reservation request failed');
    } finally {
      setBooking(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF8F5]">
        <div className="text-center space-y-3">
          <p className="font-serif text-3xl text-stone-600 font-light animate-pulse">
            Krazy Nepal Venues
          </p>
          <p className="text-xs uppercase tracking-[0.2em] text-[#C5A059]">
            Retrieving Venue Details…
          </p>
        </div>
      </div>
    );
  }

  if (disabled) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAF8F5] px-6 text-center">
        <span className="text-xs uppercase tracking-[0.25em] text-[#A07840] mb-2">Venue Notice</span>
        <h1 className="font-serif text-4xl sm:text-5xl font-light text-[#181716] mb-4">
          Venue Schedule Updating
        </h1>
        <p className="text-stone-600 max-w-md text-sm leading-relaxed mb-8 font-light">
          This venue is currently updating its celebration calendar and package details. Please explore our other verified party palaces.
        </p>
        <Link href="/hotels" className="btn-resort-primary">
          Explore Party Palaces →
        </Link>
      </div>
    );
  }

  if (!hotel) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAF8F5] px-6 text-center">
        <h1 className="font-serif text-3xl font-light text-stone-700 mb-4">Venue Not Found</h1>
        <Link href="/hotels" className="btn-resort-outline">
          Return to Venues Directory
        </Link>
      </div>
    );
  }

  const nights =
    checkIn && checkOut
      ? Math.max(0, Math.ceil((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86400000))
      : 0;

  return (
    <div className="pt-24 min-h-screen bg-[#FAF8F5]">
      {/* ── Visual Media Gallery ────────────────────────────────────────── */}
      <div className="bg-[#0E0F12] relative">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 pt-8 pb-6">
          <div className="relative aspect-[16/8] sm:aspect-[16/7] w-full overflow-hidden rounded-[2px] bg-stone-900 border border-white/10">
            {hotel.images?.length ? (
              <>
                <img
                  src={hotel.images[activeImg]}
                  alt={hotel.name}
                  className="w-full h-full object-cover transition-opacity duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20 pointer-events-none" />

                {/* Thumbnail strip switcher */}
                {hotel.images.length > 1 && (
                  <div className="absolute bottom-5 right-6 z-20 flex gap-2 overflow-x-auto max-w-full p-1 bg-black/40 backdrop-blur-sm rounded-[2px]">
                    {hotel.images.map((img, i) => (
                      <button
                        key={i}
                        onClick={() => setActiveImg(i)}
                        className={`w-14 h-9 overflow-hidden rounded-[1px] border transition-all ${
                          i === activeImg ? 'border-[#C5A059] opacity-100' : 'border-white/30 opacity-60 hover:opacity-100'
                        }`}
                      >
                        <img src={img} alt="" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="h-full flex items-center justify-center text-6xl text-white/30">
                🏛️
              </div>
            )}

            {/* Badges on hero */}
            <div className="absolute top-6 left-6 z-20 flex items-center gap-2">
              <span className="bg-[#8A1F2D] text-white text-[9px] uppercase tracking-[0.2em] font-semibold px-3 py-1 rounded-[1px]">
                Party Palace &amp; Venue
              </span>
              <span className="bg-[#0E0F12]/80 backdrop-blur-sm text-[#C5A059] text-[9px] uppercase tracking-[0.14em] font-medium px-3 py-1 border border-white/10">
                Verified Partner
              </span>
            </div>

            {/* Title overlay on bottom-left */}
            <div className="absolute bottom-6 left-6 z-20 max-w-2xl text-white pr-4">
              <h1 className="font-serif text-2xl sm:text-4xl lg:text-5xl font-light text-white leading-tight mb-2">
                {hotel.name}
              </h1>
              <p className="text-white/75 text-xs sm:text-sm font-light flex items-center gap-1.5">
                <span>📍</span>
                <span>{hotel.address.street}, {hotel.address.city}, {hotel.address.country}</span>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Main Detail Content & Reservation Console ───────────────────── */}
      <div className="max-w-7xl mx-auto px-6 sm:px-8 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-12">
        {/* Left 8 Cols: Overview, Amenities, Banquet Halls / Rate Table, Reviews */}
        <div className="lg:col-span-8 space-y-12">
          {/* Rating & Fast Facts */}
          <div className="bg-white border border-[#E6E1D8] p-6 rounded-[2px] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="text-[#C5A059] text-lg">{'★'.repeat(Math.floor(hotel.avg_rating || 5))}</span>
              <span className="font-serif text-lg font-medium text-[#181716]">{hotel.avg_rating || 5.0}</span>
              <span className="text-stone-400 text-xs font-light">({hotel.review_count || 0} Community Reviews)</span>
            </div>
            <div className="flex items-center gap-6 text-xs text-stone-500 font-light">
              <span>Event Setup: <strong className="font-medium text-[#181716]">{hotel.event_start_time || hotel.check_in_time || '10:00 AM'}</strong></span>
              <span>Event Wrap: <strong className="font-medium text-[#181716]">{hotel.event_end_time || hotel.check_out_time || '10:00 PM'}</strong></span>
            </div>
          </div>

          {/* About Venue */}
          <div className="bg-white border border-[#E6E1D8] p-8 sm:p-10 rounded-[2px]">
            <span className="editorial-pretitle">Venue Overview</span>
            <h2 className="font-serif text-2xl sm:text-3xl font-light text-[#181716] mb-4">
              About This Celebration Venue
            </h2>
            <p className="text-stone-600 text-sm sm:text-base font-light leading-relaxed whitespace-pre-line">
              {hotel.description}
            </p>

            {/* Venue Facilities */}
            {hotel.amenities?.length > 0 && (
              <div className="mt-8 pt-6 border-t border-[#F0ECE4]">
                <span className="text-[10px] uppercase tracking-[0.2em] font-semibold text-[#A07840] block mb-3">
                  Venue Facilities &amp; Inclusions
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {hotel.amenities.map((a) => (
                    <div key={a} className="flex items-center gap-2 text-xs text-stone-600 font-light">
                      <span className="text-[#C5A059]">✦</span>
                      <span>{a}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* ── Halls & Spaces Rate Table ─────────────────────────────────── */}
          <div className="bg-white border border-[#E6E1D8] p-8 sm:p-10 rounded-[2px]">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between pb-6 mb-6 border-b border-[#E6E1D8]">
              <div>
                <span className="editorial-pretitle">Banquet Halls &amp; Celebration Spaces</span>
                <h2 className="font-serif text-2xl sm:text-3xl font-light text-[#181716]">
                  {checked ? `Available Spaces (${available.length})` : 'Halls, Lawns & Packages'}
                </h2>
              </div>
              <p className="text-xs text-stone-400 font-light mt-2 sm:mt-0">
                Rates include basic venue amenities and seating setup
              </p>
            </div>

            {available.length === 0 && checked ? (
              <div className="text-center py-12 border border-dashed border-[#E6E1D8] rounded-[2px]">
                <p className="font-serif text-lg text-stone-500 font-light">No venue spaces available for chosen dates</p>
                <p className="text-xs text-stone-400 mt-1">Please try modifying your reservation dates or guest size</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="editorial-table">
                  <thead>
                    <tr>
                      <th className="w-2/5">Hall / Space &amp; Specifications</th>
                      <th className="w-2/5">Facilities &amp; Amenities</th>
                      <th className="w-1/5 text-right">Hire Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {available.map((room) => {
                      const isSelected = selRoom?.id === room.id;
                      return (
                        <tr
                          key={room.id}
                          onClick={() => setSelRoom(isSelected ? null : room)}
                          className={`cursor-pointer transition-colors duration-200 ${
                            isSelected ? 'bg-[#FAF8F5] border-l-2 border-l-[#8A1F2D]' : ''
                          }`}
                        >
                          <td className="align-top py-5">
                            <p className="font-serif text-base sm:text-lg font-medium text-[#181716] mb-1">
                              {room.name}
                            </p>
                            <p className="text-xs text-stone-500 font-light">
                              {room.type} · {room.size_sqm ? `${room.size_sqm} sq.m` : 'Main Celebration Hall'}
                            </p>
                            <p className="text-[11px] text-stone-400 font-light mt-0.5">
                              Capacity: up to {room.max_guests * 25 || 250} guests
                            </p>
                          </td>
                          <td className="align-top py-5 text-xs text-stone-600 font-light">
                            <div className="space-y-1">
                              <p className="flex items-center gap-1.5">
                                <span className="text-[#C5A059]">✓</span>
                                <span>Stage &amp; banquet seating setup</span>
                              </p>
                              <p className="flex items-center gap-1.5">
                                <span className="text-[#C5A059]">✓</span>
                                <span>Catering preparation zone</span>
                              </p>
                              {room.amenities?.slice(0, 2).map((am) => (
                                <p key={am} className="flex items-center gap-1.5 text-stone-500">
                                  <span className="text-[#C5A059]">✓</span>
                                  <span>{am}</span>
                                </p>
                              ))}
                            </div>
                          </td>
                          <td className="align-top py-5 text-right">
                            <span className="font-serif text-lg font-semibold text-[#181716] block">
                              Rs. {room.base_price.toLocaleString()}
                            </span>
                            <span className="text-[10px] text-stone-400 block font-light">booking rate</span>
                            <button
                              type="button"
                              className={`mt-2 text-[10px] uppercase tracking-wider font-semibold px-3 py-1 rounded-[1px] transition-colors ${
                                isSelected
                                  ? 'bg-[#8A1F2D] text-white'
                                  : 'border border-[#181716]/30 text-[#181716] hover:bg-[#181716] hover:text-white'
                              }`}
                            >
                              {isSelected ? 'Selected' : 'Select'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Reviews Section */}
          <div className="bg-white border border-[#E6E1D8] p-8 sm:p-10 rounded-[2px]">
            <ReviewSection targetId={hotel.id} targetType="hotel" />
          </div>
        </div>

        {/* Right 4 Cols: Sticky Reservation Console */}
        <div className="lg:col-span-4">
          <BookingForm
            checkIn={checkIn}
            setCheckIn={setCheckIn}
            checkOut={checkOut}
            setCheckOut={setCheckOut}
            guests={guests}
            setGuests={setGuests}
            checkAvailability={checkAvailability}
            selRoom={selRoom}
            nights={nights}
            handleBook={handleBook}
            booking={booking}
          />
        </div>
      </div>

      {/* ── Celebration & Wedding Vendor Showcase ─────────────────────── */}
      <div className="max-w-7xl mx-auto px-6 sm:px-8 pb-16">
        <PartyPalaceVendors venueName={hotel.name} />
      </div>
    </div>
  );
}
