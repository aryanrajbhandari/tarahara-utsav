'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { useCartStore } from '@/lib/stores';

interface Props {
  open:    boolean;
  onClose: () => void;
}

export default function CartSidebar({ open, onClose }: Props) {
  const { items, updateQuantity, removeItem, subtotal, itemCount } = useCartStore();
  const ref = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    if (open) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open, onClose]);

  // Lock body scroll
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  const shipping = subtotal() >= 2000 || subtotal() === 0 ? 0 : 150;
  const total    = subtotal() + shipping;

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 z-[60]"
            onClick={onClose}
          />

          {/* Drawer */}
          <motion.div
            ref={ref}
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="fixed top-0 right-0 bottom-0 w-full max-w-sm bg-white z-[70] flex flex-col shadow-2xl"
          >
            {/* Header */}
            <div className="flex justify-between items-center px-5 py-4 border-b border-stone-100">
              <div>
                <p className="font-serif text-xl font-light">Your cart</p>
                <p className="text-xs text-stone-400">{itemCount()} {itemCount() === 1 ? 'item' : 'items'}</p>
              </div>
              <button onClick={onClose}
                className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 hover:bg-stone-200 transition-colors text-lg">
                ✕
              </button>
            </div>

            {/* Items */}
            <div className="flex-1 overflow-y-auto">
              {items.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-stone-400 pb-20">
                  <p className="text-5xl mb-4">🛍️</p>
                  <p className="font-serif text-lg">Your cart is empty</p>
                  <button onClick={onClose}
                    className="mt-4 text-sm text-amber-600 font-medium hover:underline">
                    Continue shopping →
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-stone-100">
                  {items.map(item => (
                    <div key={item.id} className="flex gap-3 px-5 py-4">
                      <div className="w-14 h-14 rounded-xl bg-stone-100 flex items-center justify-center text-2xl shrink-0 overflow-hidden">
                        {item.image
                          ? <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                          : '📦'
                        }
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{item.name}</p>
                        <p className="text-xs text-stone-400">{item.category}</p>
                        <div className="flex items-center gap-2 mt-2">
                          <div className="flex items-center gap-1.5 border border-stone-200 rounded-lg px-1.5 py-1">
                            <button onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              className="w-5 h-5 rounded flex items-center justify-center text-sm text-stone-500 hover:bg-stone-100">−</button>
                            <span className="text-xs font-semibold w-4 text-center">{item.quantity}</span>
                            <button onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              className="w-5 h-5 rounded flex items-center justify-center text-sm text-stone-500 hover:bg-stone-100">+</button>
                          </div>
                          <button onClick={() => removeItem(item.id)}
                            className="text-xs text-red-400 hover:text-red-600 ml-auto">Remove</button>
                        </div>
                      </div>
                      <p className="font-semibold text-sm shrink-0">Rs. {(item.price * item.quantity).toFixed(2)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            {items.length > 0 && (
              <div className="border-t border-stone-100 px-5 py-5 space-y-3 bg-white">
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-stone-500">
                    <span>Subtotal</span>
                    <span>Rs. {subtotal().toFixed(2)}</span>
                  </div>
                  {shipping > 0 ? (
                    <div className="flex justify-between text-stone-400 text-xs">
                      <span>Shipping</span><span>Rs. {shipping.toFixed(2)}</span>
                    </div>
                  ) : (
                    <div className="flex justify-between text-green-600 text-xs">
                      <span>Free shipping</span><span>✓</span>
                    </div>
                  )}
                  <div className="flex justify-between font-semibold text-base pt-1.5 border-t border-stone-100">
                    <span>Total</span>
                    <span>Rs. {total.toFixed(2)}</span>
                  </div>
                </div>
                <Link href="/checkout" onClick={onClose}
                  className="block w-full bg-stone-900 text-amber-400 font-semibold py-3.5 rounded-xl text-center border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all text-sm">
                  Proceed to checkout
                </Link>
                <button onClick={onClose}
                  className="block w-full text-stone-500 text-sm text-center py-2 hover:text-stone-900 transition-colors">
                  Continue shopping
                </button>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
