'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { useCartStore, useAuthStore } from '@/lib/stores';
import { ordersApi, paymentsApi, usersApi } from '@/lib/api';

const PAYMENT_METHODS = [
  {
    id: 'connectips',
    label: 'ConnectIPS Bank Transfer',
    icon: '🏛',
    desc: 'Direct real-time settlement via authorized Nepali banking accounts.',
  },
  {
    id: 'cod',
    label: 'Cash on Arrival / Delivery',
    icon: '💵',
    desc: 'Settle in cash upon physical arrival at the venue or upon package delivery.',
  },
  {
    id: 'demo',
    label: 'Instant Sandbox Payment (Test / Demo)',
    icon: '⚡',
    desc: 'Immediate 1-click confirmation for preview testing without live bank credentials.',
  },
];

function CheckoutContent() {
  const router = useRouter();
  const sp = useSearchParams();
  const { user, isAuthenticated, updateUser } = useAuthStore();
  const { items, subtotal, clearCart } = useCartStore();

  const bookingId = sp.get('booking_id');
  const amount = sp.get('amount');
  const type = sp.get('type') ?? 'order'; // booking | ticket | order

  const [coupon, setCoupon] = useState('');
  const [discount, setDiscount] = useState(0);
  const [couponOk, setCouponOk] = useState(false);
  const [method, setMethod] = useState('connectips');
  const [placing, setPlacing] = useState(false);
  const [saveAddressToProfile, setSaveAddressToProfile] = useState(true);
  const [address, setAddress] = useState({
    full_name: user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() : '',
    street: user?.street || '',
    city: user?.city || '',
    state: user?.state || '',
    country: user?.country || 'Nepal',
    zip_code: user?.zip_code || '',
    phone: user?.phone || '',
  });

  const hasSavedAddress = Boolean(user?.street || user?.city);

  useEffect(() => {
    if (user) {
      setAddress((prev) => ({
        full_name: prev.full_name || `${user.first_name || ''} ${user.last_name || ''}`.trim(),
        street: prev.street || user.street || '',
        city: prev.city || user.city || '',
        state: prev.state || user.state || '',
        country: prev.country || user.country || 'Nepal',
        zip_code: prev.zip_code || user.zip_code || '',
        phone: prev.phone || user.phone || '',
      }));
    }
  }, [user]);

  useEffect(() => {
    return () => {
      toast.dismiss();
    };
  }, []);

  if (!isAuthenticated && type !== 'ticket') {
    if (typeof window !== 'undefined') {
      router.push('/login');
    }
    return null;
  }

  const orderSubtotal = bookingId && amount ? Number(amount) : subtotal();
  const shipping = !bookingId && orderSubtotal < 2000 && orderSubtotal > 0 ? 150 : 0;
  const total = Math.max(0, orderSubtotal - discount + shipping);

  const isProduction = process.env.NODE_ENV === 'production';
  const availablePaymentMethods = PAYMENT_METHODS.filter((pm) => {
    if ((type === 'ticket' || type === 'vote') && pm.id === 'cod') return false;
    if (isProduction && pm.id === 'demo') return false;
    return true;
  });

  async function applyCode() {
    if (!coupon.trim()) return;
    try {
      const res = await ordersApi.validateCoupon(coupon.trim(), orderSubtotal);
      setDiscount(res.data.discount_amt);
      setCouponOk(true);
      toast.success(`Privilege voucher applied — ${(res.data.discount_rate * 100).toFixed(0)}% privilege deducted!`);
    } catch (e: any) {
      const detail = e?.response?.data?.detail;
      const msg = typeof detail === 'string' ? detail : 'Invalid or expired voucher code';
      toast.error(msg);
    }
  }

  async function handlePlaceOrder() {
    if (placing) return;

    if (!bookingId) {
      if (items.length === 0) return toast.error('Your shopping bag is currently empty');
      if (!address.full_name.trim() || !address.street.trim() || !address.city.trim() || !address.phone.trim()) {
        return toast.error('Please complete guest delivery information (Name, Street, City, Phone)');
      }
    }

    setPlacing(true);
    try {
      let refId = bookingId;
      let refType = type;

      if (!bookingId) {
        if (type === 'ticket') {
          toast.error('Ticket reservation reference is missing. Please select your tickets from the event page.');
          router.push('/events');
          setPlacing(false);
          return;
        }

        if (!isAuthenticated) {
          toast.error('Please sign in to complete your shop order.');
          router.push('/login');
          setPlacing(false);
          return;
        }

        const orderRes = await ordersApi.create({
          items: items.map((i) => ({ product_id: i.id || (i as any)._id, quantity: i.quantity })),
          shipping_address: address,
          coupon_code: couponOk ? coupon : undefined,
        });
        const orderData = orderRes.data;
        refId = orderData.id || orderData._id;
        refType = 'order';
        clearCart();

        // Save delivery address to user's profile if opted-in
        if (isAuthenticated && saveAddressToProfile) {
          const profilePatch = {
            street: address.street.trim(),
            city: address.city.trim(),
            state: address.state.trim(),
            country: address.country.trim() || 'Nepal',
            zip_code: address.zip_code.trim(),
            phone: address.phone.trim(),
          };
          usersApi.updateMe(profilePatch)
            .then((res) => {
              if (res.data?.user) updateUser(res.data.user);
              else updateUser(profilePatch);
            })
            .catch((err) => console.error('Failed to sync address to profile:', err));
        }
      }

      if (!refId || refId === 'undefined') {
        toast.error('Unable to initialize checkout. Please retry.');
        setPlacing(false);
        return;
      }

      let toastId: string | number | undefined;

      if (method === 'connectips') {
        toastId = toast.loading('Transferring to ConnectIPS gateway…');
        const res = await paymentsApi.initiateConnectIPS({
          amount: total,
          reference_id: refId,
          reference_type: refType,
        });

        const data = res.data;
        const form = document.createElement('form');
        form.method = 'POST';
        form.action = data.gateway_url;

        const fields = {
          MERCHANTID: data.merchant_id,
          APPID: data.app_id,
          APPNAME: data.app_name,
          TXNID: data.txn_id,
          TXNDATE: data.txn_date,
          TXNCRNCY: data.txn_crncy,
          TXNAMT: data.txn_amt,
          REFERENCEID: data.reference_id,
          REMARKS: data.remarks,
          PARTICULARS: data.particulars,
          TOKEN: data.token,
          RU: (typeof window !== 'undefined' && window.location.origin)
            ? `${window.location.origin}/checkout/callback`
            : (data.ru || data.return_url || '/checkout/callback'),
        };

        for (const [key, value] of Object.entries(fields)) {
          const input = document.createElement('input');
          input.type = 'hidden';
          input.name = key;
          input.value = value as string;
          form.appendChild(input);
        }

        document.body.appendChild(form);
        form.submit();
        return;
      } else if (method === 'cod') {
        toastId = toast.loading('Confirming reservation on arrival…');
        const res = await paymentsApi.confirmCOD({
          amount: total,
          reference_id: refId,
          reference_type: refType,
        });
        if (toastId) toast.dismiss(toastId);
        toast.success(res.data.message || 'Settlement Confirmed on Arrival!');
        router.push(`/checkout/callback?status=cod&type=${refType}&reference_id=${refId}`);
        return;
      } else if (method === 'demo') {
        toastId = toast.loading('Processing sandbox payment…');
        const res = await paymentsApi.confirmDemo({
          amount: total,
          reference_id: refId,
          reference_type: refType,
        });
        if (toastId) toast.dismiss(toastId);
        toast.success('Payment Verified Successfully!');
        router.push(`/checkout/callback?status=success&type=${refType}&reference_id=${refId}&TXNID=${res.data.payment_id}`);
        return;
      } else {
        toast.error('Payment method not supported');
        setPlacing(false);
      }
    } catch (e: any) {
      toast.dismiss();
      const detail = e?.response?.data?.detail;
      const msg = typeof detail === 'string' ? detail : 'Checkout failed';
      toast.error(msg);
      setPlacing(false);
    }

  }

  const af = (field: string, val: string) => setAddress((a) => ({ ...a, [field]: val }));

  return (
    <div className="pt-24 sm:pt-28 min-h-screen bg-[#FAF8F5]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <span className="editorial-pretitle">Guest Settlement</span>
        <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl font-light text-[#181716] mb-6 sm:mb-8">
          Complete Your Reservation
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Left: Guest & Payment Info (7 cols) */}
          <div className="lg:col-span-7 space-y-6 sm:space-y-8">
            {/* Delivery address (if boutique order) */}
            {!bookingId && (
              <div className="bg-white border border-[#E6E1D8] p-5 sm:p-8 rounded-xl shadow-sm">
                <div className="flex items-start justify-between gap-2 mb-5 sm:mb-6">
                  <div>
                    <span className="text-[10px] uppercase tracking-[0.2em] font-semibold text-[#A07840] block mb-1">
                      Recipient Details
                    </span>
                    <h3 className="font-serif text-xl sm:text-2xl font-light text-[#181716]">
                      Delivery Destination
                    </h3>
                  </div>
                  {hasSavedAddress && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                      <span>✓</span> Saved Address Auto-filled
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                  {[
                    ['full_name', 'Full Guest Name', 'col-span-1 sm:col-span-2'],
                    ['street', 'Street Address / Residence', 'col-span-1 sm:col-span-2'],
                    ['city', 'City', ''],
                    ['state', 'State / Province', ''],
                    ['country', 'Country', ''],
                    ['zip_code', 'Postal Code', ''],
                    ['phone', 'Telephone / Mobile', 'col-span-1 sm:col-span-2'],
                  ].map(([f, lbl, cls]) => (
                    <div key={f} className={cls}>
                      <label className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#726D64] block mb-1.5">
                        {lbl}
                      </label>
                      <input
                        value={(address as any)[f]}
                        onChange={(e) => af(f, e.target.value)}
                        className="w-full border border-[#E6E1D8] rounded-lg px-3.5 py-2.5 text-xs text-[#181716] outline-none focus:border-[#C5A059] bg-[#FAF8F5]/50 font-light transition-colors"
                      />
                    </div>
                  ))}
                </div>

                {isAuthenticated && (
                  <label className="mt-4 pt-4 border-t border-[#F0ECE4] flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={saveAddressToProfile}
                      onChange={(e) => setSaveAddressToProfile(e.target.checked)}
                      className="w-4 h-4 rounded border-[#E6E1D8] text-[#8A1F2D] focus:ring-[#8A1F2D]/20 accent-[#8A1F2D]"
                    />
                    <span className="text-xs text-stone-600 font-light">
                      Save this delivery address to my profile for faster checkout next time
                    </span>
                  </label>
                )}
              </div>
            )}

            {/* Payment Method Selector */}
            <div className="bg-white border border-[#E6E1D8] p-5 sm:p-8 rounded-xl shadow-sm">
              <span className="text-[10px] uppercase tracking-[0.2em] font-semibold text-[#A07840] block mb-1">
                Settlement
              </span>
              <h3 className="font-serif text-xl sm:text-2xl font-light text-[#181716] mb-5 sm:mb-6">
                Select Payment Channel
              </h3>
              <div className="space-y-3 mb-6">
                {availablePaymentMethods.map((pm) => {
                  const isSelected = method === pm.id;
                  return (
                    <div
                      key={pm.id}
                      onClick={() => setMethod(pm.id)}
                      className={`flex items-start gap-3.5 sm:gap-4 border p-4 sm:p-5 rounded-xl cursor-pointer transition-all ${
                        isSelected
                          ? 'border-[#8A1F2D] bg-[#FAF8F5]'
                          : 'border-[#E6E1D8] hover:border-stone-400 bg-white'
                      }`}
                    >
                      <span className="text-xl sm:text-2xl mt-0.5">{pm.icon}</span>
                      <div className="flex-1 min-w-0">
                        <p className="font-serif text-sm sm:text-base font-medium text-[#181716]">{pm.label}</p>
                        <p className="text-xs text-stone-500 font-light leading-relaxed mt-0.5">{pm.desc}</p>
                      </div>
                      <div
                        className={`w-4 h-4 rounded-full border flex items-center justify-center text-[10px] mt-1 shrink-0 ${
                          isSelected ? 'bg-[#8A1F2D] border-[#8A1F2D] text-white' : 'border-stone-300'
                        }`}
                      >
                        {isSelected && '✓'}
                      </div>
                    </div>
                  );
                })}
              </div>

              {method === 'connectips' && (
                <div className="bg-[#FAF8F5] border border-[#E6E1D8] p-3.5 sm:p-4 text-xs text-stone-600 font-light rounded-lg">
                  You will be securely routed to the ConnectIPS inter-bank gateway to verify your credentials.
                </div>
              )}
              {method === 'cod' && (
                <div className="bg-[#FAF8F5] border border-[#E6E1D8] p-3.5 sm:p-4 text-xs text-stone-600 font-light rounded-lg">
                  Payment will be accepted in cash upon physical arrival at the venue office or upon carrier delivery.
                </div>
              )}
              {method === 'demo' && (
                <div className="bg-[#FAF8F5] border border-[#E6E1D8] p-3.5 sm:p-4 text-xs text-stone-600 font-light rounded-lg">
                  Sandbox demonstration mode: Instantly confirms the order for testing purposes.
                </div>
              )}
            </div>
          </div>

          {/* Right: Summary Rail (5 cols) */}
          <div className="lg:col-span-5">
            <div className="bg-white border border-[#E6E1D8] p-5 sm:p-8 rounded-xl sticky top-28 shadow-editorial space-y-5 sm:space-y-6">
              <div className="border-b border-[#F0ECE4] pb-4">
                <span className="text-[10px] uppercase tracking-[0.25em] font-medium text-[#A07840] block mb-1">
                  Settlement Breakdown
                </span>
                <h3 className="font-serif text-2xl font-light text-[#181716]">
                  Summary of Charges
                </h3>
              </div>

              {/* Order / Booking detail */}
              {!bookingId && items.length > 0 && (
                <div className="space-y-3 border-b border-[#F0ECE4] pb-4">
                  {items.map((item) => (
                    <div key={item.id} className="flex justify-between items-center text-xs">
                      <div className="flex items-center gap-2 truncate">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#C5A059] shrink-0" />
                        <span className="font-medium truncate text-[#181716]">{item.name}</span>
                        <span className="text-stone-400">×{item.quantity}</span>
                      </div>
                      <span className="font-serif font-medium text-sm text-[#181716] shrink-0">
                        Rs. {(item.price * item.quantity).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {bookingId && (
                <div className="bg-[#FAF8F5] border border-[#E6E1D8] p-3 text-xs rounded-lg">
                  <p className="font-medium text-[#181716] capitalize">
                    {type === 'ticket' ? 'Event Admission Pass' : type === 'vote' ? 'Official Voting Ballot' : 'Celebration Venue Booking'}
                  </p>
                  <p className="text-stone-400 font-mono text-[10px] mt-0.5">
                    Reference ID: {String(bookingId).slice(0, 16)}…
                  </p>
                </div>
              )}

              {/* Privilege Code */}
              {!bookingId && (
                <div className="flex gap-2">
                  <input
                    value={coupon}
                    onChange={(e) => setCoupon(e.target.value)}
                    placeholder="Voucher or Privilege Code"
                    disabled={couponOk}
                    className="flex-1 border border-[#E6E1D8] rounded-lg px-3.5 py-2.5 text-xs outline-none focus:border-[#C5A059] bg-[#FAF8F5]/50 font-light uppercase tracking-wider"
                  />
                  <button
                    onClick={applyCode}
                    disabled={couponOk || !coupon}
                    className="btn-resort-dark py-2.5 px-4 text-[10px] rounded-lg disabled:opacity-40"
                  >
                    Apply
                  </button>
                </div>
              )}

              {/* Subtotals & Final */}
              <div className="space-y-2 text-xs text-stone-600 font-light border-t border-[#F0ECE4] pt-4">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-serif text-sm text-[#181716]">Rs. {orderSubtotal.toLocaleString()}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-[#8A1F2D]">
                    <span>Privilege Deduction</span>
                    <span>−Rs. {discount.toLocaleString()}</span>
                  </div>
                )}
                {shipping > 0 && (
                  <div className="flex justify-between">
                    <span>Delivery Service</span>
                    <span>Rs. {shipping}</span>
                  </div>
                )}
                {shipping === 0 && !bookingId && orderSubtotal > 0 && (
                  <div className="flex justify-between text-[#C5A059]">
                    <span>Delivery Service</span>
                    <span className="uppercase tracking-wider text-[10px] font-semibold">Complimentary</span>
                  </div>
                )}
                <div className="flex justify-between items-baseline font-semibold text-base pt-3 border-t border-[#E6E1D8] text-[#181716]">
                  <span className="uppercase tracking-wider text-xs">Total Amount</span>
                  <span className="font-serif text-2xl text-[#8A1F2D]">Rs. {total.toLocaleString()}</span>
                </div>
              </div>

              {/* Authorize Payment CTA */}
              <button
                onClick={handlePlaceOrder}
                disabled={placing}
                className="w-full btn-resort-primary py-3.5 sm:py-4 text-xs sm:text-sm text-center block disabled:opacity-50 rounded-xl shadow-md font-medium tracking-wider"
              >
                {placing ? 'Authorizing Settlement…' : `Confirm & Settle Rs. ${total.toLocaleString()} →`}
              </button>

              <p className="text-[10px] text-stone-400 text-center uppercase tracking-widest font-light">
                🔒 Protected by 256-bit bank-grade encryption
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FAF8F5]">
          <div className="animate-pulse text-stone-400 font-serif text-xl">Preparing Secure Checkout…</div>
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
