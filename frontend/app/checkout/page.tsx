'use client';

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { useCartStore, useAuthStore } from '@/lib/stores';
import { ordersApi, paymentsApi } from '@/lib/api';

const PAYMENT_METHODS = [
  { id: 'connectips', label: 'ConnectIPS (Bank Transfer)', icon: '🏦', desc: 'Secure direct payment via Nepali bank accounts.' },
  { id: 'cod', label: 'Cash on Delivery / Pay on Arrival', icon: '💵', desc: 'Pay with cash upon physical delivery or when arriving at the venue/hotel.' },
  { id: 'demo', label: 'Instant Sandbox Payment (Test / Demo)', icon: '⚡', desc: 'Instant 1-click confirmation for testing without live bank credentials.' },
];

function CheckoutContent() {
  const router      = useRouter();
  const sp          = useSearchParams();
  const { isAuthenticated } = useAuthStore();
  const { items, subtotal, clearCart } = useCartStore();

  // Direct booking/ticket checkout via query params
  const bookingId  = sp.get('booking_id');
  const amount     = sp.get('amount');
  const type       = sp.get('type') ?? 'order';  // booking | ticket | order

  const [coupon,   setCoupon]   = useState('');
  const [discount, setDiscount] = useState(0);
  const [couponOk, setCouponOk] = useState(false);
  const [method,   setMethod]   = useState('connectips');
  const [placing,  setPlacing]  = useState(false);
  const [address,  setAddress]  = useState({
    full_name: '', street: '', city: '', state: '', country: 'Nepal', zip_code: '', phone: '',
  });

  if (!isAuthenticated) {
    if (typeof window !== 'undefined') {
      router.push('/login');
    }
    return null;
  }

  const orderSubtotal  = bookingId && amount ? Number(amount) : subtotal();
  const shipping       = !bookingId && orderSubtotal < 2000 && orderSubtotal > 0 ? 150 : 0;
  const total          = Math.max(0, orderSubtotal - discount + shipping);

  // Tickets require online payment — no COD allowed for events
  // In production, sandbox demo payment is disabled
  const isProduction = process.env.NODE_ENV === 'production';
  const availablePaymentMethods = PAYMENT_METHODS.filter((pm) => {
    if (type === 'ticket' && pm.id === 'cod') return false;
    if (isProduction && pm.id === 'demo') return false;
    return true;
  });

  async function applyCode() {
    if (!coupon.trim()) return;
    try {
      const res = await ordersApi.validateCoupon(coupon.trim(), orderSubtotal);
      setDiscount(res.data.discount_amt);
      setCouponOk(true);
      toast.success(`Coupon applied — ${(res.data.discount_rate * 100).toFixed(0)}% off!`);
    } catch (e: any) {
      const detail = e?.response?.data?.detail;
      const msg = typeof detail === 'string' ? detail : 'Invalid or expired coupon';
      toast.error(msg);
    }
  }

  async function handlePlaceOrder() {
    if (!bookingId) {
      if (items.length === 0) return toast.error('Your cart is empty');
      if (!address.full_name.trim() || !address.street.trim() || !address.city.trim() || !address.phone.trim()) {
        return toast.error('Please fill in your shipping address details (Name, Street, City, Phone)');
      }
    }
    
    setPlacing(true);
    try {
      let refId = bookingId;
      let refType = type;

      if (!bookingId) {
        // Shop order
        const orderRes = await ordersApi.create({
          items: items.map((i) => ({ product_id: i.id || (i as any)._id, quantity: i.quantity })),
          shipping_address: address,
          coupon_code: couponOk ? coupon : undefined,
        });
        const orderData = orderRes.data;
        refId = orderData.id || orderData._id;
        refType = 'order';
        clearCart();
      }

      if (!refId || refId === 'undefined') {
        toast.error('Unable to initialize checkout. Please try again.');
        setPlacing(false);
        return;
      }

      if (method === 'connectips') {
        toast.loading('Redirecting to ConnectIPS...', { duration: 10000 });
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
          RU: data.ru || data.return_url || `${window.location.origin}/checkout/callback`,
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
        toast.loading('Confirming Cash on Delivery / Pay on Arrival...', { duration: 4000 });
        const res = await paymentsApi.confirmCOD({
          amount: total,
          reference_id: refId,
          reference_type: refType,
        });
        toast.success(res.data.message || 'Order Placed Successfully!');
        router.push(`/checkout/callback?status=cod&type=${refType}&reference_id=${refId}`);
        return;
      } else if (method === 'demo') {
        toast.loading('Processing sandbox payment...', { duration: 4000 });
        const res = await paymentsApi.confirmDemo({
          amount: total,
          reference_id: refId,
          reference_type: refType,
        });
        toast.success('Payment Verified Successfully!');
        router.push(`/checkout/callback?status=success&type=${refType}&reference_id=${refId}&TXNID=${res.data.payment_id}`);
        return;
      } else {
        toast.error('Payment method not supported');
        setPlacing(false);
      }

    } catch (e: any) {
      const detail = e?.response?.data?.detail;
      const msg = typeof detail === 'string' ? detail : 'Checkout failed';
      toast.error(msg);
      setPlacing(false);
    }
  }

  const af = (field: string, val: string) => setAddress((a) => ({ ...a, [field]: val }));

  return (
    <div className="pt-[60px] min-h-screen bg-stone-50">
      <div className="max-w-5xl mx-auto px-6 py-12">
        <h1 className="font-serif text-3xl font-light mb-8">Checkout</h1>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
          {/* Left: form */}
          <div className="lg:col-span-3 space-y-6">

            {/* Shipping (only for shop orders) */}
            {!bookingId && (
              <div className="bg-white border border-stone-200 rounded-2xl p-6">
                <p className="font-semibold text-sm mb-4">Shipping address</p>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    ['full_name','Full name','col-span-2'],
                    ['street','Street address','col-span-2'],
                    ['city','City',''],
                    ['state','State / Province',''],
                    ['country','Country',''],
                    ['zip_code','ZIP / Postal code',''],
                    ['phone','Phone number','col-span-2'],
                  ].map(([f, lbl, cls]) => (
                    <div key={f} className={cls}>
                      <label className="text-[11px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">{lbl}</label>
                      <input value={(address as any)[f]} onChange={(e) => af(f, e.target.value)}
                        className="w-full border border-stone-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Payment method */}
            <div className="bg-white border border-stone-200 rounded-2xl p-6">
              <p className="font-semibold text-sm mb-4">Payment method</p>
              <div className="space-y-3 mb-5">
                {availablePaymentMethods.map((pm) => (
                  <div key={pm.id} onClick={() => setMethod(pm.id)}
                    className={`flex items-start gap-3.5 border rounded-2xl p-4 cursor-pointer transition-all ${
                      method === pm.id ? 'border-amber-400 bg-amber-50/60 shadow-sm' : 'border-stone-200 hover:border-stone-300 bg-white'
                    }`}>
                    <span className="text-2xl mt-0.5">{pm.icon}</span>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-stone-900">{pm.label}</p>
                      <p className="text-xs text-stone-500 mt-0.5 leading-relaxed">{pm.desc}</p>
                    </div>
                    <div className={`w-5 h-5 rounded-full border flex items-center justify-center text-xs mt-0.5 ${
                      method === pm.id ? 'bg-amber-400 border-amber-400 text-stone-900 font-bold' : 'border-stone-300'
                    }`}>
                      {method === pm.id && '✓'}
                    </div>
                  </div>
                ))}
              </div>

              {method === 'connectips' && (
                <div className="bg-stone-50 rounded-xl p-4 text-xs text-stone-500 text-center">
                  You will be securely redirected to ConnectIPS to authenticate and complete your bank payment.
                </div>
              )}
              {method === 'cod' && (
                <div className="bg-amber-50/50 rounded-xl p-4 text-xs text-amber-800 text-center border border-amber-200">
                  💵 You can pay in cash upon physical arrival / delivery. Please keep the exact amount ready.
                </div>
              )}
              {method === 'demo' && (
                <div className="bg-emerald-50 rounded-xl p-4 text-xs text-emerald-800 text-center border border-emerald-200">
                  ⚡ Sandbox Mode: Confirms the order instantly without charging a real bank account.
                </div>
              )}
            </div>
          </div>

          {/* Right: summary */}
          <div className="lg:col-span-2">
            <div className="bg-white border border-stone-200 rounded-2xl p-6 sticky top-20">
              <p className="font-semibold text-sm mb-4">Order summary</p>

              {/* Items */}
              {!bookingId && items.length > 0 && (
                <div className="space-y-3 mb-4">
                  {items.map((item) => (
                    <div key={item.id} className="flex justify-between items-center text-sm">
                      <div className="flex items-center gap-2">
                        <span className="text-base">{item.image ? '' : '📦'}</span>
                        <div>
                          <p className="font-medium text-sm leading-tight">{item.name}</p>
                          <p className="text-xs text-stone-400">× {item.quantity}</p>
                        </div>
                      </div>
                      <span className="font-medium">Rs. {(item.price * item.quantity).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              )}

              {bookingId && (
                <div className="bg-stone-50 rounded-xl p-3 mb-4 text-sm">
                  <p className="font-medium capitalize">{type} payment</p>
                  <p className="text-stone-400 text-xs mt-0.5">Reference: {String(bookingId).slice(0, 12)}…</p>
                </div>
              )}

              {/* Coupon (shop only) */}
              {!bookingId && (
                <div className="flex gap-2 mb-4">
                  <input value={coupon} onChange={(e) => setCoupon(e.target.value)} placeholder="Coupon code"
                    disabled={couponOk}
                    className="flex-1 border border-stone-200 rounded-xl px-3 py-2 text-sm outline-none focus:border-amber-400 transition disabled:opacity-50" />
                  <button onClick={applyCode} disabled={couponOk || !coupon}
                    className="px-4 py-2 bg-stone-900 text-amber-400 text-sm font-semibold rounded-xl disabled:opacity-40 hover:bg-amber-400 hover:text-stone-900 transition-all">
                    Apply
                  </button>
                </div>
              )}

              {/* Totals */}
              <div className="space-y-2 text-sm border-t border-stone-100 pt-4 mb-5">
                <div className="flex justify-between text-stone-500"><span>Subtotal</span><span>Rs. {orderSubtotal.toFixed(2)}</span></div>
                {discount > 0 && <div className="flex justify-between text-green-600"><span>Discount</span><span>−Rs. {discount.toFixed(2)}</span></div>}
                {shipping > 0 && <div className="flex justify-between text-stone-500"><span>Shipping</span><span>Rs. {shipping.toFixed(2)}</span></div>}
                {shipping === 0 && !bookingId && orderSubtotal > 0 && <div className="flex justify-between text-green-600 text-xs"><span>Free shipping</span><span>✓</span></div>}
                <div className="flex justify-between font-semibold text-base pt-2 border-t border-stone-100">
                  <span>Total</span><span>Rs. {total.toFixed(2)}</span>
                </div>
              </div>

              <button onClick={handlePlaceOrder} disabled={placing}
                className="w-full bg-stone-900 text-amber-400 font-semibold py-3.5 rounded-xl border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all disabled:opacity-50">
                {placing ? 'Processing…' : `Pay Rs. ${total.toFixed(2)}`}
              </button>
              <p className="text-[11px] text-stone-400 text-center mt-3">🔒 Secured with 256-bit SSL encryption</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-stone-50">
        <div className="animate-pulse text-stone-400">Loading Checkout...</div>
      </div>
    }>
      <CheckoutContent />
    </Suspense>
  );
}
