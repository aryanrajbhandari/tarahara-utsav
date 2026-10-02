'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { ordersApi } from '@/lib/api';
import { useAuthStore } from '@/lib/stores';
import type { Order } from '@/types';
import Link from 'next/link';

const STATUS_STYLE: Record<string, string> = {
  pending:   'bg-amber-50 text-amber-800 border border-amber-200',
  confirmed: 'bg-blue-50  text-blue-800  border border-blue-200',
  shipped:   'bg-purple-50 text-purple-800 border border-purple-200',
  delivered: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  cancelled: 'bg-red-50   text-red-700   border border-red-200',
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
    <div className="pt-28 pb-20 min-h-screen bg-[#FAF8F5]">
      <div className="max-w-5xl mx-auto px-6 sm:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E6E1D8]">
          <div>
            <span className="editorial-pretitle">Boutique &amp; Marketplace</span>
            <h1 className="font-serif text-3xl sm:text-4xl font-light text-[#181716]">
              Marketplace Orders
            </h1>
            <p className="text-stone-500 text-xs sm:text-sm mt-1 font-light">
              Track shipments, download invoices, and review your purchases from Tarahara vendors.
            </p>
          </div>
          <Link href="/account" className="text-xs text-[#A07840] hover:text-[#8A1F2D] font-medium transition-colors">
            ← Return to Member Desk
          </Link>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white border border-[#E6E1D8] rounded-[2px] p-6 animate-pulse h-32" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="text-center py-20 bg-white border border-[#E6E1D8] rounded-[2px]">
            <p className="text-4xl mb-3">🛍️</p>
            <h2 className="font-serif text-xl font-light text-[#181716]">No orders placed yet</h2>
            <p className="text-stone-500 text-xs sm:text-sm font-light mt-1 max-w-sm mx-auto">
              Discover authentic Tarahara crafts, organic produce, and curated local items in our shop.
            </p>
            <button
              onClick={() => router.push('/shop')}
              className="mt-6 btn-resort-primary py-2.5 px-6 text-xs"
            >
              Browse the Marketplace →
            </button>
          </div>
        ) : (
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
                  className="bg-white border border-[#E6E1D8] rounded-[2px] overflow-hidden hover:border-[#C5A059] transition-all shadow-[0_2px_12px_rgba(0,0,0,0.02)]"
                >
                  {/* Header Row */}
                  <div
                    className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer hover:bg-[#FAF8F5]/50 transition-colors"
                    onClick={() => setExpanded(isOpen ? null : orderId)}
                  >
                    <div className="flex items-center gap-4">
                      {/* Product thumbnail strip */}
                      <div className="flex -space-x-2 shrink-0">
                        {o.items.slice(0, 3).map((item, ii) => (
                          <div
                            key={ii}
                            className="w-12 h-14 rounded-[1px] border border-[#E6E1D8] bg-[#FAF8F5] overflow-hidden"
                          >
                            {item.image ? (
                              <img src={item.image} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-sm">📦</div>
                            )}
                          </div>
                        ))}
                        {o.items.length > 3 && (
                          <div className="w-12 h-14 rounded-[1px] border border-[#E6E1D8] bg-[#181716] text-[#C5A059] flex items-center justify-center text-[10px] font-semibold">
                            +{o.items.length - 3}
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="flex items-center gap-3 mb-1 flex-wrap">
                          <h2 className="font-serif text-lg font-medium text-[#181716]">{o.order_number}</h2>
                          <span className={`text-[9px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-[1px] ${STATUS_STYLE[o.status]}`}>
                            {o.status}
                          </span>
                        </div>
                        <p className="text-xs text-stone-400 font-light">
                          {o.items.length} item{o.items.length > 1 ? 's' : ''} · Placed {orderDate}
                        </p>
                        {o.tracking_number && (
                          <p className="text-xs text-[#A07840] font-medium mt-0.5">
                            Tracking: {o.tracking_number}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Right: total + pay button + expand toggle */}
                    <div className="text-right flex items-center gap-4 self-end md:self-auto">
                      {o.status === 'pending' && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            router.push(`/checkout?booking_id=${orderId}&amount=${o.total}&type=order`);
                          }}
                          className="btn-resort-primary py-1.5 px-3.5 text-[11px]"
                        >
                          Pay Now →
                        </button>
                      )}
                      <div>
                        <p className="text-[9px] uppercase tracking-wider text-stone-400 block font-medium">
                          {o.status === 'pending' ? 'Amount Due' : 'Total'}
                        </p>
                        <p className="font-serif text-xl font-light text-[#181716]">
                          Rs. {o.total.toLocaleString()}
                        </p>
                      </div>
                      <span className={`text-stone-400 transform transition-transform ${isOpen ? 'rotate-180' : ''}`}>
                        ▾
                      </span>
                    </div>
                  </div>

                  {/* Expanded Detail Panel */}
                  <AnimatePresence>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        className="overflow-hidden"
                      >
                        <div className="border-t border-[#E6E1D8] p-6 bg-[#FAF8F5] space-y-6">
                          {/* Shipment Progress */}
                          {o.status !== 'cancelled' && (
                            <div className="bg-white rounded-[2px] border border-[#E6E1D8] p-5">
                              <span className="editorial-pretitle block mb-3">Delivery Milestones</span>
                              <div className="flex items-center justify-between gap-1">
                                {STATUS_STEPS.map((s, si) => {
                                  const isReached = si <= stepIdx;
                                  const isCurrent = si === stepIdx;
                                  return (
                                    <div key={s} className="flex-1 flex flex-col items-center gap-1.5">
                                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold transition-all ${
                                        isCurrent
                                          ? 'bg-[#8A1F2D] text-white ring-4 ring-[#8A1F2D]/10'
                                          : isReached
                                          ? 'bg-emerald-100 text-emerald-800'
                                          : 'bg-stone-100 text-stone-400'
                                      }`}>
                                        {si + 1}
                                      </div>
                                      <span className={`text-[10px] uppercase tracking-wider font-semibold ${isReached ? 'text-[#181716]' : 'text-stone-300'}`}>
                                        {s}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {o.status === 'cancelled' && (
                            <div className="bg-red-50 border border-red-200 rounded-[2px] p-4 text-center">
                              <p className="text-red-700 font-medium text-xs">This order has been cancelled.</p>
                            </div>
                          )}

                          {/* Order Items Breakdown */}
                          <div className="bg-white rounded-[2px] border border-[#E6E1D8] p-5">
                            <span className="editorial-pretitle block mb-3">Items Included</span>
                            <div className="space-y-3">
                              {o.items.map((item, ii) => (
                                <div key={ii} className="flex items-center gap-3">
                                  <div className="w-10 h-12 rounded-[1px] bg-[#FAF8F5] overflow-hidden shrink-0 border border-[#E6E1D8]">
                                    {item.image ? (
                                      <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                                    ) : (
                                      <div className="w-full h-full flex items-center justify-center text-sm">📦</div>
                                    )}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-xs font-medium text-[#181716] truncate">{item.name}</p>
                                    <p className="text-[11px] text-stone-400 font-light">Qty: {item.quantity} × Rs. {item.price.toLocaleString()}</p>
                                  </div>
                                  <p className="font-serif text-sm font-medium text-[#181716]">
                                    Rs. {(item.price * item.quantity).toLocaleString()}
                                  </p>
                                </div>
                              ))}
                            </div>

                            {/* Totals */}
                            <div className="border-t border-[#F0ECE4] mt-4 pt-3 space-y-1.5 text-xs font-light">
                              <div className="flex justify-between text-stone-500">
                                <span>Subtotal</span>
                                <span>Rs. {o.subtotal.toLocaleString()}</span>
                              </div>
                              {o.discount > 0 && (
                                <div className="flex justify-between text-emerald-700">
                                  <span>Discount {o.coupon_code && <span className="font-mono text-[10px] bg-emerald-50 px-1 py-0.5 rounded ml-1">{o.coupon_code}</span>}</span>
                                  <span>−Rs. {o.discount.toLocaleString()}</span>
                                </div>
                              )}
                              {o.shipping > 0 && (
                                <div className="flex justify-between text-stone-500">
                                  <span>Shipping</span>
                                  <span>Rs. {o.shipping.toLocaleString()}</span>
                                </div>
                              )}
                              <div className="flex justify-between font-medium text-[#181716] pt-2 border-t border-[#F0ECE4]">
                                <span>Total Paid</span>
                                <span className="font-serif text-base text-[#8A1F2D]">Rs. {o.total.toLocaleString()}</span>
                              </div>
                            </div>
                          </div>

                          {/* Shipping Address */}
                          {o.shipping_address && (
                            <div className="bg-white rounded-[2px] border border-[#E6E1D8] p-5">
                              <span className="editorial-pretitle block mb-2">Delivery Address</span>
                              <p className="text-xs text-[#181716] font-light">
                                {o.shipping_address.street}, {o.shipping_address.city}
                                {o.shipping_address.state && `, ${o.shipping_address.state}`}
                                {o.shipping_address.zip_code && ` ${o.shipping_address.zip_code}`}
                              </p>
                              <p className="text-[11px] text-stone-400 font-light mt-0.5">{o.shipping_address.country}</p>
                            </div>
                          )}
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
    </div>
  );
}
