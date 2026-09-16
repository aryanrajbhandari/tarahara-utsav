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

export default function HotelDetailPage() {
  const { slug }  = useParams<{ slug: string }>();
  const router    = useRouter();
  const { isAuthenticated } = useAuthStore();

  const [hotel,      setHotel]      = useState<Hotel | null>(null);
  const [loading,    setLoading]    = useState(true);
  const [selRoom,    setSelRoom]    = useState<Room | null>(null);
  const [checkIn,    setCheckIn]    = useState('');
  const [checkOut,   setCheckOut]   = useState('');
  const [guests,     setGuests]     = useState(2);
  const [booking,    setBooking]    = useState(false);
  const [activeImg,  setActiveImg]  = useState(0);
  const [available,  setAvailable]  = useState<Room[]>([]);
  const [checked,    setChecked]    = useState(false);
  const [disabled,   setDisabled]   = useState(false);

  useEffect(() => {
    hotelsApi.get(slug)
      .then((r) => { setHotel(r.data); setAvailable(r.data.rooms ?? []); })
      .catch((e: any) => {
        if (e?.response?.status === 400) {
          setDisabled(true);
        } else {
          toast.error('Hotel not found');
        }
      })
      .finally(() => setLoading(false));
  }, [slug]);

  async function checkAvailability() {
    if (!checkIn || !checkOut) return toast.error('Please select dates');
    if (checkOut <= checkIn)   return toast.error('Check-out must be after check-in');
    const hotelId = hotel?.id || (hotel as any)?._id;
    if (!hotelId) return toast.error('Hotel details missing');
    try {
      const r = await hotelsApi.availability(hotelId, { check_in: checkIn, check_out: checkOut, guests });
      setAvailable(r.data.available_rooms);
      setChecked(true);
      if (r.data.available_rooms.length === 0) toast.info('No rooms available for these dates');
    } catch { toast.error('Could not check availability'); }
  }

  async function handleBook() {
    if (!isAuthenticated) { router.push('/login'); return; }
    if (!selRoom)  return toast.error('Please select a room');
    if (!checkIn || !checkOut) return toast.error('Please select dates');
    const roomId = selRoom.id || (selRoom as any)._id;
    if (!roomId) return toast.error('Room details missing');
    setBooking(true);
    try {
      const r = await bookingsApi.create({ room_id: roomId, check_in: checkIn, check_out: checkOut, guests });
      const bookingId = r.data.id || r.data._id;
      toast.success('Booking created! Proceeding to payment…');
      router.push(`/checkout?booking_id=${bookingId}&amount=${r.data.total_price}&type=booking`);
    } catch (e: any) {
      toast.error(e?.response?.data?.detail ?? 'Booking failed');
    } finally { setBooking(false); }
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-pulse text-4xl">🏨</div>
    </div>
  );
  if (disabled) return (
    <div className="min-h-screen flex flex-col items-center justify-center -mt-[60px] px-4">
      <div className="text-6xl mb-6">🚧</div>
      <h1 className="font-serif text-4xl font-light mb-4">Coming Soon</h1>
      <p className="text-stone-500 text-center max-w-md">
        The hotel booking module is currently undergoing maintenance and upgrades. Please check back later!
      </p>
      <button onClick={() => router.push('/')} className="mt-8 px-6 py-2.5 bg-stone-900 text-white rounded-full text-sm font-medium hover:bg-stone-800 transition-colors">
        Return Home
      </button>
    </div>
  );
  if (!hotel) return <div className="text-center py-20 text-stone-500">Hotel not found</div>;

  const nights = checkIn && checkOut
    ? Math.max(0, Math.ceil((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86400000))
    : 0;

  return (
    <div className="pt-[60px]">
      {/* Image gallery */}
      <div className="bg-stone-900 h-[420px] relative overflow-hidden">
        {hotel.images?.length ? (
          <>
            <img src={hotel.images[activeImg]} alt={hotel.name} className="w-full h-full object-cover opacity-80" />
            {hotel.images.length > 1 && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2">
                {hotel.images.map((_, i) => (
                  <button key={i} onClick={() => setActiveImg(i)}
                    className={`w-2 h-2 rounded-full transition-all ${i === activeImg ? 'bg-amber-400 w-5' : 'bg-white/40'}`}
                  />
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="h-full flex items-center justify-center text-8xl">🏨</div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-stone-900/60 to-transparent" />
        <div className="absolute bottom-8 left-8">
          <span className="bg-amber-400/20 text-amber-400 border border-amber-400/30 text-xs font-semibold px-3 py-1 rounded-full">{hotel.type}</span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-3 gap-10">
        {/* Left: details */}
        <div className="lg:col-span-2 space-y-8">
          {/* Title */}
          <div>
            <h1 className="font-serif text-4xl font-light mb-2">{hotel.name}</h1>
            <p className="text-stone-500 flex items-center gap-1.5 text-sm">
              📍 {hotel.address.street}, {hotel.address.city}, {hotel.address.country}
            </p>
            <div className="flex items-center gap-3 mt-2">
              <span className="text-amber-400">{'★'.repeat(Math.floor(hotel.avg_rating || 4))}</span>
              <span className="text-sm text-stone-500">{hotel.avg_rating} · {hotel.review_count} reviews</span>
              <span className="text-sm text-stone-400">·</span>
              <span className="text-sm text-stone-500">{'⭐'.repeat(hotel.star_rating)} star hotel</span>
            </div>
          </div>

          {/* Description */}
          <div>
            <h2 className="font-semibold text-base mb-3">About</h2>
            <p className="text-stone-600 leading-relaxed text-sm">{hotel.description}</p>
          </div>

          {/* Amenities */}
          {hotel.amenities?.length > 0 && (
            <div>
              <h2 className="font-semibold text-base mb-3">Amenities</h2>
              <div className="flex flex-wrap gap-2">
                {hotel.amenities.map((a) => (
                  <span key={a} className="bg-stone-100 text-stone-600 text-xs font-medium px-3 py-1.5 rounded-full">{a}</span>
                ))}
              </div>
            </div>
          )}

          {/* Check-in/out info */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="bg-stone-50 rounded-2xl p-4">
              <p className="text-stone-400 text-xs mb-1">Check-in</p>
              <p className="font-semibold">{hotel.check_in_time}</p>
            </div>
            <div className="bg-stone-50 rounded-2xl p-4">
              <p className="text-stone-400 text-xs mb-1">Check-out</p>
              <p className="font-semibold">{hotel.check_out_time}</p>
            </div>
          </div>

          {/* Available rooms */}
          <div>
            <h2 className="font-semibold text-base mb-4">
              {checked ? `Available rooms (${available.length})` : 'All rooms'}
            </h2>
            {available.length === 0 && checked ? (
              <p className="text-stone-400 text-sm py-6 text-center border border-dashed border-stone-200 rounded-2xl">
                No rooms available for the selected dates
              </p>
            ) : (
              <div className="space-y-3">
                {available.map((room) => (
                  <motion.div
                    key={room.id}
                    whileHover={{ y: -2 }}
                    onClick={() => setSelRoom(selRoom?.id === room.id ? null : room)}
                    className={`border rounded-2xl p-5 cursor-pointer transition-all ${
                      selRoom?.id === room.id
                        ? 'border-amber-400 bg-amber-50'
                        : 'border-stone-200 hover:border-stone-300 bg-white'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-semibold text-sm">{room.name}</p>
                        <p className="text-xs text-stone-400 mt-0.5">{room.type} · Room {room.room_number} · Floor {room.floor}</p>
                        <p className="text-xs text-stone-400 mt-0.5">
                          Max {room.max_guests} guests · {room.bed_type} · {room.size_sqm}m²
                        </p>
                        {room.amenities?.length > 0 && (
                          <div className="flex gap-1.5 mt-2 flex-wrap">
                            {room.amenities.slice(0, 4).map((a) => (
                              <span key={a} className="bg-stone-100 text-stone-500 text-[10px] px-2 py-0.5 rounded-full">{a}</span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="text-right shrink-0 ml-4">
                        <p className="font-semibold text-lg">Rs. {room.base_price}</p>
                        <p className="text-xs text-stone-400">/night</p>
                        {nights > 0 && <p className="text-xs text-amber-600 font-medium mt-1">Rs. {room.base_price * nights} total</p>}
                      </div>
                    </div>
                    {selRoom?.id === room.id && (
                      <div className="mt-2 pt-2 border-t border-amber-200">
                        <p className="text-xs text-amber-700 font-medium">✓ Selected</p>
                      </div>
                    )}
                  </motion.div>
                ))}
              </div>
            )}
          </div>
          
          {/* Reviews */}
          <div className="mt-12 pt-8 border-t border-stone-200">
            <ReviewSection targetId={hotel.id} targetType="hotel" />
          </div>
        </div>

        {/* Right: booking widget */}
        <div className="lg:col-span-1">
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
    </div>
  );
}
