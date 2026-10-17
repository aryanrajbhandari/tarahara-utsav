'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { useCartStore } from '@/lib/stores';

interface Props {
  open: boolean;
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
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  const shipping = subtotal() >= 2000 || subtotal() === 0 ? 0 : 150;
  const total = subtotal() + shipping;

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Subtle Dim Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px] z-[90]"
            onClick={onClose}
          />

          {/* Luxury Drawer */}
          <motion.div
            ref={ref}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="fixed top-0 right-0 bottom-0 w-full max-w-md bg-[#FAF8F5] z-[95] flex flex-col shadow-2xl border-l border-[#E6E1D8]"
          >
            {/* Header */}
            <div className="flex justify-between items-center px-6 py-5 border-b border-[#E6E1D8] bg-white">
              <div>
                <span className="text-[9px] uppercase tracking-[0.25em] text-[#A07840] font-semibold block">
                  The Boutique Collection
                </span>
                <p className="font-serif text-xl sm:text-2xl font-light text-[#181716]">
                  Your Shopping Bag
                </p>
                <p className="text-[11px] text-stone-400 font-light">
                  {itemCount()} {itemCount() === 1 ? 'curated item' : 'curated items'}
                </p>
              </div>
              <button
                onClick={onClose}
                aria-label="Close bag"
                className="w-8 h-8 rounded-full border border-stone-200 flex items-center justify-center text-stone-500 hover:text-stone-900 transition-colors text-sm"
              >
                ✕
              </button>
            </div>

            {/* Bag Items */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3 sm:space-y-4">
              {items.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center py-16 sm:py-20">
                  <span className="text-4xl text-stone-300 font-serif mb-3">🛍️</span>
                  <p className="font-serif text-2xl text-stone-600 font-light mb-1">Your bag is empty</p>
                  <p className="text-xs text-stone-400 font-light mb-6 max-w-xs">
                    Explore our curated collection of Himalayan teas, crafts, and resort merchandise.
                  </p>
                  <button
                    onClick={onClose}
                    className="btn-resort-outline py-2.5 px-6 text-[10px] rounded-lg"
                  >
                    Explore Boutique →
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="bg-white border border-[#E6E1D8] p-3.5 sm:p-4 rounded-xl flex gap-3.5 sm:gap-4 items-center shadow-xs"
                    >
                      <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-lg bg-[#FAF8F5] border border-[#E6E1D8] overflow-hidden shrink-0 flex items-center justify-center">
                        {item.image ? (
                          <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-xl">🛍️</span>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="font-serif text-xs sm:text-sm font-medium text-[#181716] truncate">
                          {item.name}
                        </p>
                        <p className="text-[10px] text-stone-400 uppercase tracking-wider">
                          {item.category}
                        </p>
                        <div className="flex items-center gap-3 mt-1.5 sm:mt-2">
                          <div className="flex items-center border border-[#E6E1D8] rounded-md bg-[#FAF8F5] overflow-hidden">
                            <button
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              className="px-2.5 py-0.5 text-xs text-stone-600 hover:text-black hover:bg-stone-100 transition-colors"
                            >
                              −
                            </button>
                            <span className="px-2 text-xs font-mono font-medium">{item.quantity}</span>
                            <button
                              onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              className="px-2.5 py-0.5 text-xs text-stone-600 hover:text-black hover:bg-stone-100 transition-colors"
                            >
                              +
                            </button>
                          </div>
                          <button
                            onClick={() => removeItem(item.id)}
                            className="text-[10px] uppercase tracking-wider text-red-500 hover:underline"
                          >
                            Remove
                          </button>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="font-serif font-medium text-xs sm:text-sm text-[#181716] block">
                          Rs. {(item.price * item.quantity).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer Summary & Checkout */}
            {items.length > 0 && (
              <div className="border-t border-[#E6E1D8] p-5 sm:p-6 bg-white space-y-3 sm:space-y-4">
                <div className="space-y-2 text-xs text-stone-600 font-light">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="font-serif text-sm text-[#181716]">Rs. {subtotal().toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Delivery</span>
                    {shipping === 0 ? (
                      <span className="text-[#8A1F2D] font-medium uppercase tracking-wider text-[10px]">
                        Complimentary
                      </span>
                    ) : (
                      <span>Rs. {shipping}</span>
                    )}
                  </div>
                  <div className="flex justify-between items-baseline font-semibold text-base pt-2 border-t border-[#F0ECE4] text-[#181716]">
                    <span className="uppercase tracking-wider text-xs">Total</span>
                    <span className="font-serif text-lg text-[#8A1F2D]">Rs. {total.toLocaleString()}</span>
                  </div>
                </div>

                <Link
                  href="/checkout"
                  onClick={onClose}
                  className="w-full btn-resort-primary py-3.5 text-xs text-center block rounded-xl shadow-md font-medium tracking-wider"
                >
                  Proceed to Secure Checkout →
                </Link>
                <button
                  onClick={onClose}
                  className="w-full text-center text-xs text-stone-500 hover:text-stone-900 transition-colors uppercase tracking-wider py-1"
                >
                  Continue Browsing
                </button>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
