'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { ordersApi } from '@/lib/api';
import { useAuthStore } from '@/lib/stores';
import type { Order } from '@/types';

const STATUS_STYLE: Record<string, string> = {
  pending:   'bg-amber-50 text-amber-700 border border-amber-200',
  confirmed: 'bg-blue-50  text-blue-700  border border-blue-200',
  shipped:   'bg-violet-50 text-violet-700 border border-violet-200',
  delivered: 'bg-green-50 text-green-700 border border-green-200',
  cancelled: 'bg-red-50   text-red-600   border border-red-200',
};

const STATUS_ICON: Record<string, string> = {
  pending:   '⏳',
  confirmed: '✓',
  shipped:   '🚚',
  delivered: '📦',
};

const STATUS_STEPS = ['pending', 'confirmed', 'shipped', 'delivered'];

export default function MyOrdersPage() {
  const { isAuthenticated } = useAuthStore();
  const router = useRouter();

  const [orders, setOrders]     = useState<Order[]>([]);
  const [loading, setLoading]   = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) { router.push('/login'); return; }
    fetchOrders();
  }, [isAuthenticated, router]);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await ordersApi.my();
      setOrders(res.data.data ?? []);
    } catch {
      toast.error('Failed to load your orders.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pt-[60px] max-w-4xl mx-auto px-6 py-12 space-y-8">
      <div>
        <h1 className="font-serif text-3xl font-light">My Orders</h1>
        <p className="text-stone-400 text-xs mt-1">Track shipments, view invoices, and review your purchase history</p>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white border border-stone-200 rounded-3xl p-6 animate-pulse h-32" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        /* ── Premium Empty State ────────────────────────────────── */
        <div className="text-center py-24 bg-white border border-stone-200 rounded-3xl shadow-sm">
          <div className="w-20 h-20 mx-auto mb-5 rounded-full bg-stone-50 border border-stone-100 flex items-center justify-center">
            <span className="text-4xl">🛍️</span>
          </div>
          <p className="font-serif text-xl text-stone-800">No orders placed yet</p>
          <p className="text-stone-400 text-xs mt-1.5 max-w-xs mx-auto">Discover authentic Tarahara crafts, local delicacies, and curated souvenirs in our shop.</p>
          <button
            onClick={() => router.push('/shop')}
            className="mt-6 bg-stone-900 text-amber-400 font-semibold py-2.5 px-6 rounded-xl border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all text-xs"
          >
            Browse the Shop →
          </button>
        </div>
      ) : (
        /* ── Order Cards ───────────────────────────────────────── */
        <div className="space-y-5">
          {orders.map((o, i) => {
            const orderId = (o as any).id ?? (o as any)._id ?? '';
            const stepIdx = STATUS_STEPS.indexOf(o.status);
            const isOpen = expanded === orderId;
            const orderDate = new Date(o.created_at).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

            return (
              <motion.div
                key={orderId}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="bg-white border border-stone-200 rounded-3xl overflow-hidden shadow-sm"
              >
                {/* ── Header Row (always visible) ────────────── */}
                <div
                  className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer hover:bg-stone-50/50 transition-colors"
                  onClick={() => setExpanded(isOpen ? null : orderId)}
                >
                  {/* Left: thumbnail strip + summary */}
                  <div className="flex items-start gap-4">
                    {/* Product thumbnail strip */}
                    <div className="flex -space-x-3 shrink-0">
                      {o.items.slice(0, 3).map((item, ii) => (
                        <div
                          key={ii}
                          className="w-12 h-12 rounded-xl border-2 border-white bg-stone-100 overflow-hidden shadow-sm"
                        >
                          {item.image ? (
                            <img src={item.image} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-lg">📦</div>
                          )}
                        </div>
                      ))}
                      {o.items.length > 3 && (
                        <div className="w-12 h-12 rounded-xl border-2 border-white bg-stone-900 text-white flex items-center justify-center text-[10px] font-bold shadow-sm">
                          +{o.items.length - 3}
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center gap-3 mb-1 flex-wrap">
                        <h2 className="font-semibold text-stone-900">{o.order_number}</h2>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${STATUS_STYLE[o.status]}`}>
                          {o.status}
                        </span>
                      </div>
                      <p className="text-xs text-stone-400">
                        {o.items.length} item{o.items.length > 1 ? 's' : ''} · Placed {orderDate}
                      </p>
                      {o.tracking_number && (
                        <p className="text-xs text-amber-600 font-medium mt-0.5">
                          Tracking: {o.tracking_number}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right: total + pay button + expand cue */}
                  <div className="text-right flex items-center gap-4">
                    {o.status === 'pending' && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          router.push(`/checkout?booking_id=${orderId}&amount=${o.total}&type=order`);
                        }}
                        className="bg-stone-900 text-amber-400 font-semibold px-3.5 py-1.5 rounded-xl text-xs hover:bg-amber-400 hover:text-stone-900 transition-all shadow-sm shrink-0"
                      >
                        Pay Now →
                      </button>
                    )}
                    <div>
                      <p className="text-[10px] uppercase font-bold text-stone-400">{o.status === 'pending' ? 'Amount Due' : 'Total'}</p>
                      <p className="font-bold text-xl text-stone-900 font-serif">रू {o.total.toFixed(2)}</p>
                    </div>
                    <div className={`w-7 h-7 rounded-full border border-stone-200 flex items-center justify-center text-stone-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}>
                      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 4.5L6 7.5L9 4.5" />
                      </svg>
                    </div>
                  </div>
                </div>

                {/* ── Expanded Detail Panel ───────────────────── */}
                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className="overflow-hidden"
                    >
                      <div className="border-t border-stone-100 p-6 bg-stone-50/50 space-y-5">
                        {/* Shipment Progress Tracker */}
                        {o.status !== 'cancelled' && (
                          <div className="bg-white rounded-2xl border border-stone-200 p-5">
                            <p className="text-[10px] uppercase font-bold tracking-wider text-stone-400 mb-4">Shipment Progress</p>
                            <div className="flex items-center justify-between gap-1">
                              {STATUS_STEPS.map((s, si) => {
                                const isReached = si <= stepIdx;
                                const isCurrent = si === stepIdx;
                                return (
                                  <div key={s} className="flex-1 flex flex-col items-center gap-2">
                                    <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold transition-all
                                      ${isCurrent ? 'bg-amber-400 text-stone-900 ring-4 ring-amber-100' :
                                        isReached ? 'bg-green-100 text-green-700 border border-green-200' :
                                        'bg-stone-100 text-stone-300 border border-stone-200'}`}
                                    >
                                      {STATUS_ICON[s]}
                                    </div>
                                    <span className={`text-[10px] font-semibold capitalize ${isReached ? 'text-stone-700' : 'text-stone-300'}`}>
                                      {s}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                            {/* Progress bar connecting the dots */}
                            <div className="mt-3 h-1.5 bg-stone-100 rounded-full relative overflow-hidden">
                              <motion.div
                                className="absolute inset-y-0 left-0 bg-amber-400 rounded-full"
                                initial={{ width: 0 }}
                                animate={{ width: `${Math.min(100, ((stepIdx + 1) / STATUS_STEPS.length) * 100)}%` }}
                                transition={{ duration: 0.6, ease: 'easeOut' }}
                              />
                            </div>
                          </div>
                        )}

                        {o.status === 'cancelled' && (
                          <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-center">
                            <p className="text-red-700 font-semibold text-sm">This order has been cancelled</p>
                            <p className="text-red-400 text-xs mt-0.5">Contact support for refund inquiries</p>
                          </div>
                        )}

                        {/* Order Items Breakdown */}
                        <div className="bg-white rounded-2xl border border-stone-200 p-5">
                          <p className="text-[10px] uppercase font-bold tracking-wider text-stone-400 mb-3">Items Ordered</p>
                          <div className="space-y-3">
                            {o.items.map((item, ii) => (
                              <div key={ii} className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-lg bg-stone-100 overflow-hidden shrink-0 border border-stone-200">
                                  {item.image ? (
                                    <img src={item.image} alt="" className="w-full h-full object-cover" />
                                  ) : (
                                    <div className="w-full h-full flex items-center justify-center text-sm">📦</div>
                                  )}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium text-stone-800 truncate">{item.name}</p>
                                  <p className="text-xs text-stone-400">Qty: {item.quantity} × रू {item.price.toFixed(2)}</p>
                                </div>
                                <p className="font-semibold text-sm text-stone-900">रू {(item.price * item.quantity).toFixed(2)}</p>
                              </div>
                            ))}
                          </div>

                          {/* Invoice totals */}
                          <div className="border-t border-stone-100 mt-4 pt-3 space-y-1.5 text-sm">
                            <div className="flex justify-between text-stone-500">
                              <span>Subtotal</span>
                              <span>रू {o.subtotal.toFixed(2)}</span>
                            </div>
                            {o.discount > 0 && (
                              <div className="flex justify-between text-green-600">
                                <span>Discount {o.coupon_code && <span className="text-[10px] font-mono bg-green-50 px-1.5 py-0.5 rounded ml-1">{o.coupon_code}</span>}</span>
                                <span>−रू {o.discount.toFixed(2)}</span>
                              </div>
                            )}
                            {o.shipping > 0 && (
                              <div className="flex justify-between text-stone-400">
                                <span>Shipping</span>
                                <span>रू {o.shipping.toFixed(2)}</span>
                              </div>
                            )}
                            <div className="flex justify-between font-bold text-stone-900 pt-2 border-t border-stone-100">
                              <span>Total Paid</span>
                              <span className="font-serif text-lg">रू {o.total.toFixed(2)}</span>
                            </div>
                          </div>
                        </div>

                        {/* Shipping Address */}
                        {o.shipping_address && (
                          <div className="bg-white rounded-2xl border border-stone-200 p-5">
                            <p className="text-[10px] uppercase font-bold tracking-wider text-stone-400 mb-2">Delivery Address</p>
                            <p className="text-sm text-stone-700">
                              {o.shipping_address.street}, {o.shipping_address.city}
                              {o.shipping_address.state && `, ${o.shipping_address.state}`}
                              {o.shipping_address.zip_code && ` ${o.shipping_address.zip_code}`}
                            </p>
                            <p className="text-xs text-stone-400 mt-0.5">{o.shipping_address.country}</p>
                          </div>
                        )}

                        {/* Receipt ID */}
                        <div className="flex items-center justify-between text-xs text-stone-400 pt-2">
                          <span>Receipt <span className="font-mono uppercase text-stone-500">#{orderId.slice(-8)}</span></span>
                          <span>{orderDate}</span>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
