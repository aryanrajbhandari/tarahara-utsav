'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { adminApi } from '@/lib/api';
import EmptyState from '@/components/shared/EmptyState';

interface OrderItem {
  product_id: string;
  name: string;
  price: number;
  quantity: number;
  image?: string;
}

interface Order {
  id?: string;
  _id?: string;
  user_id: string;
  order_number: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  coupon_code?: string;
  shipping: number;
  total: number;
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
  payment_id?: string;
  shipping_address: {
    full_name: string;
    street: string;
    city: string;
    state: string;
    country: string;
    zip_code: string;
    phone?: string;
  };
  tracking_number?: string;
  notes?: string;
  created_at: string;
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Modal State
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [ordersRes, usersRes] = await Promise.all([
        adminApi.listOrders({ limit: 100 }),
        adminApi.listUsers({ limit: 200 })
      ]);
      setOrders(ordersRes.data.data ?? []);
      setUsers(usersRes.data.data ?? []);
    } catch (err: any) {
      toast.error('Failed to load orders database.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getUserName = (userId: string) => {
    const u = users.find(x => (x.id === userId || x._id === userId));
    return u ? `${u.first_name} ${u.last_name}` : `ID: ...${userId.slice(-6).toUpperCase()}`;
  };

  const getUserEmail = (userId: string) => {
    const u = users.find(x => (x.id === userId || x._id === userId));
    return u ? u.email : '—';
  };

  const handleUpdateStatus = async (id: string, status: Order['status']) => {
    let trackingNumber = '';
    if (status === 'shipped') {
      const track = prompt('Please enter courier tracking number (optional):');
      if (track === null) return; // cancelled prompt
      trackingNumber = track;
    }

    setActionLoading(id);
    try {
      await adminApi.updateOrderStatus(id, status, trackingNumber || undefined);
      setOrders(prev => prev.map(o => ((o.id === id || o._id === id) ? { ...o, status, tracking_number: trackingNumber || o.tracking_number } : o)));
      toast.success(`Order status updated to ${status}.`);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to update order status.');
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  const getStatusBadge = (status: Order['status']) => {
    switch (status) {
      case 'confirmed':
        return 'bg-green-50 text-green-700 border border-green-200';
      case 'shipped':
        return 'bg-blue-50 text-blue-700 border border-blue-200';
      case 'delivered':
        return 'bg-stone-100 text-stone-700 border border-stone-200';
      case 'cancelled':
        return 'bg-red-50 text-red-600 border border-red-200';
      case 'pending':
      default:
        return 'bg-amber-50 text-amber-700 border border-amber-200';
    }
  };

  const openDetails = (order: Order) => {
    setSelectedOrder(order);
    setDetailsModalOpen(true);
  };

  return (
    <div className="p-7">
      {/* Header */}
      <div className="mb-8">
        <h1 className="font-serif text-3xl font-light">E-Commerce Orders</h1>
        <p className="text-stone-400 text-xs mt-1">Fulfill product shipments, track tracking codes, and review invoice details</p>
      </div>

      {/* Table */}
      {loading ? (
        <div className="animate-pulse bg-white rounded-3xl h-64 border border-stone-200" />
      ) : orders.length === 0 ? (
        <EmptyState
          icon="🛍️"
          title="No orders placed yet"
          description="Your customers haven't placed any orders in the shop yet. When they buy items, their purchase records and shipping details will list here."
          accentColor="amber"
        />
      ) : (
        <div className="bg-white border border-stone-200 rounded-3xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm admin-table border-collapse">
              <thead>
                <tr className="bg-stone-50/75 border-b border-stone-100 text-stone-500 text-left">
                  <th className="p-4 pl-6 font-medium text-xs uppercase tracking-wide">Order No</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Customer</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Items Purchased</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Invoice Total</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Status</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Tracking</th>
                  <th className="p-4 pr-6 font-medium text-xs uppercase tracking-wide text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {orders.map((order) => {
                  const orderId = order.id ?? order._id ?? '';
                  const guestName = getUserName(order.user_id);
                  const guestEmail = getUserEmail(order.user_id);
                  const itemsCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
                  const itemsSummary = order.items.map(i => `${i.name} (x${i.quantity})`).join(', ');

                  return (
                    <tr key={orderId} className="hover:bg-stone-50/30 transition-colors">
                      <td className="p-4 pl-6 font-mono text-xs font-bold text-stone-700 uppercase">
                        #{order.order_number}
                      </td>
                      <td className="p-4">
                        <p className="font-semibold text-stone-900">{guestName}</p>
                        <p className="text-[10px] text-stone-400">{guestEmail}</p>
                      </td>
                      <td className="p-4 max-w-[200px]">
                        <p className="font-semibold text-stone-800 truncate text-xs">{itemsSummary}</p>
                        <p className="text-[10px] text-stone-400">{itemsCount} {itemsCount === 1 ? 'item' : 'items'} total</p>
                      </td>
                      <td className="p-4 font-bold text-stone-900">
                        रू {order.total.toLocaleString('ne-NP')}
                      </td>
                      <td className="p-4">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${getStatusBadge(order.status)}`}>
                          {order.status}
                        </span>
                      </td>
                      <td className="p-4 font-mono text-xs text-stone-500">
                        {order.tracking_number ? (
                          <span className="bg-stone-100 px-2 py-0.5 rounded border border-stone-200">{order.tracking_number}</span>
                        ) : (
                          <span className="text-stone-300">N/A</span>
                        )}
                      </td>
                      <td className="p-4 pr-6 text-right space-x-2">
                        <button onClick={() => openDetails(order)} className="text-stone-600 hover:text-stone-900 text-xs font-semibold underline">Details</button>
                        
                        {order.status === 'pending' && (
                          <button
                            disabled={actionLoading === orderId}
                            onClick={() => handleUpdateStatus(orderId, 'confirmed')}
                            className="text-green-600 hover:text-green-800 text-xs font-medium"
                          >
                            Confirm
                          </button>
                        )}
                        {order.status === 'confirmed' && (
                          <button
                            disabled={actionLoading === orderId}
                            onClick={() => handleUpdateStatus(orderId, 'shipped')}
                            className="text-blue-600 hover:text-blue-800 text-xs font-medium"
                          >
                            Ship
                          </button>
                        )}
                        {order.status === 'shipped' && (
                          <button
                            disabled={actionLoading === orderId}
                            onClick={() => handleUpdateStatus(orderId, 'delivered')}
                            className="text-green-600 hover:text-green-800 text-xs font-medium"
                          >
                            Deliver
                          </button>
                        )}
                        {(order.status === 'pending' || order.status === 'confirmed') && (
                          <button
                            disabled={actionLoading === orderId}
                            onClick={() => handleUpdateStatus(orderId, 'cancelled')}
                            className="text-red-500 hover:text-red-700 text-xs font-medium"
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Details Viewer Modal */}
      <AnimatePresence>
        {detailsModalOpen && selectedOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setDetailsModalOpen(false)} className="fixed inset-0 bg-stone-950/40 backdrop-blur-sm" />

            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border border-stone-200 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl relative z-10 max-h-[85vh] flex flex-col"
            >
              {/* Modal Header */}
              <div className="px-6 py-5 border-b border-stone-100 flex justify-between items-center bg-stone-50/50">
                <div>
                  <h3 className="font-serif text-lg">Purchase Invoice</h3>
                  <p className="text-stone-400 text-[10px] mt-0.5">Order Number: <span className="font-mono text-stone-600">#{selectedOrder.order_number}</span></p>
                </div>
                <button onClick={() => setDetailsModalOpen(false)} className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 hover:bg-stone-200 transition-colors text-xs">✕</button>
              </div>

              {/* Modal Content */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                
                {/* Shipping address & customer */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-stone-50 rounded-2xl p-4 border border-stone-100">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-2">Customer Account</p>
                    <p className="font-semibold text-stone-900 text-xs">{getUserName(selectedOrder.user_id)}</p>
                    <p className="text-stone-500 text-[10px] mt-0.5">{getUserEmail(selectedOrder.user_id)}</p>
                  </div>
                  <div className="bg-stone-50 rounded-2xl p-4 border border-stone-100">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-2">Delivery Address</p>
                    <p className="font-semibold text-stone-900 text-xs">
                      {selectedOrder.shipping_address?.full_name}
                    </p>
                    <p className="text-stone-500 text-[10px] mt-0.5">
                      {selectedOrder.shipping_address?.street}, {selectedOrder.shipping_address?.city}, {selectedOrder.shipping_address?.state}, {selectedOrder.shipping_address?.country} ({selectedOrder.shipping_address?.zip_code})
                    </p>
                    {selectedOrder.shipping_address?.phone && (
                      <p className="text-[10px] text-stone-400 mt-1">Tel: {selectedOrder.shipping_address.phone}</p>
                    )}
                  </div>
                </div>

                {/* Items Summary Table */}
                <div className="space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Cart Inventory</p>
                  <div className="border border-stone-200 rounded-2xl overflow-hidden">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="bg-stone-50 border-b border-stone-100 text-stone-500 font-medium">
                          <th className="p-3">Product</th>
                          <th className="p-3 text-center">Qty</th>
                          <th className="p-3 text-right">Price</th>
                          <th className="p-3 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {selectedOrder.items.map((item, idx) => (
                          <tr key={idx}>
                            <td className="p-3 font-medium text-stone-900">{item.name}</td>
                            <td className="p-3 text-center text-stone-500">{item.quantity}</td>
                            <td className="p-3 text-right text-stone-500">रू {item.price.toLocaleString('ne-NP')}</td>
                            <td className="p-3 text-right text-stone-900 font-bold">रू {(item.price * item.quantity).toLocaleString('ne-NP')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Pricing Summary */}
                <div className="space-y-1.5 border-t border-stone-100 pt-4">
                  <div className="flex justify-between text-xs text-stone-500">
                    <span>Subtotal:</span>
                    <span className="font-semibold">रू {selectedOrder.subtotal.toLocaleString('ne-NP')}</span>
                  </div>
                  {selectedOrder.discount > 0 && (
                    <div className="flex justify-between text-xs text-green-600">
                      <span>Discount {selectedOrder.coupon_code ? `(${selectedOrder.coupon_code})` : ''}:</span>
                      <span className="font-semibold">− रू {selectedOrder.discount.toLocaleString('ne-NP')}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-xs text-stone-500">
                    <span>Shipping Fee:</span>
                    <span className="font-semibold">रू {selectedOrder.shipping.toLocaleString('ne-NP')}</span>
                  </div>
                  <div className="flex justify-between text-sm text-stone-900 font-bold border-t border-stone-150 pt-2">
                    <span>Order Invoice Total:</span>
                    <span className="text-amber-600">रू {selectedOrder.total.toLocaleString('ne-NP')}</span>
                  </div>
                </div>

                {/* Tracking & Notes */}
                <div className="grid grid-cols-2 gap-4 border-t border-stone-100 pt-4 text-xs">
                  <div>
                    <label className="text-[9px] font-bold uppercase tracking-wider text-stone-400 block mb-1">Logistics / Tracking</label>
                    {selectedOrder.tracking_number ? (
                      <p className="font-semibold text-stone-900 bg-stone-100 border border-stone-200 px-2.5 py-1 rounded w-fit font-mono">{selectedOrder.tracking_number}</p>
                    ) : (
                      <p className="text-stone-400">Shipment has not been assigned a tracking number.</p>
                    )}
                  </div>
                  <div>
                    <label className="text-[9px] font-bold uppercase tracking-wider text-stone-400 block mb-1">Customer Notes</label>
                    <p className="text-stone-600 italic">
                      {selectedOrder.notes ? `"${selectedOrder.notes}"` : 'No delivery instructions entered.'}
                    </p>
                  </div>
                </div>

              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
