'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { useCartStore } from '@/lib/stores';
import type { Product } from '@/types';

const BG_COLORS = [
  'bg-amber-50', 'bg-green-50', 'bg-violet-50',
  'bg-sky-50', 'bg-rose-50', 'bg-teal-50',
];

export default function ProductCard({ product, index = 0 }: { product: Product; index?: number }) {
  const { addItem, toggleWishlist, wishlist } = useCartStore();
  const prodId     = product.id || (product as any)._id || '';
  const isWished   = wishlist.includes(prodId);
  const bgColor    = BG_COLORS[index % BG_COLORS.length];
  const hasDiscount = product.compare_price && product.compare_price > product.price;

  function handleAddToCart(e: React.MouseEvent) {
    e.preventDefault();
    if (!prodId) return;
    addItem({
      id:       prodId,
      name:     product.name,
      price:    product.price,
      quantity: 1,
      category: product.category,
      image:    product.images?.[0],
    });
    toast.success(`${product.name} added to cart`);
  }

  function handleWishlist(e: React.MouseEvent) {
    e.preventDefault();
    if (!prodId) return;
    toggleWishlist(prodId);
    toast(isWished ? 'Removed from wishlist' : '♥ Saved to wishlist');
  }

  return (
    <Link href={`/shop/${product.slug}`}>
      <motion.article
        whileHover={{ y: -4, boxShadow: '0 20px 40px rgba(0,0,0,0.08)' }}
        transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        className="bg-white border border-stone-200 rounded-2xl overflow-hidden cursor-pointer group"
      >
        {/* Image */}
        <div className={`h-28 sm:h-52 ${bgColor} flex items-center justify-center relative`}>
          {product.images?.[0]
            ? <img src={product.images[0]} alt={product.name} className="w-full h-full object-cover" />
            : <span className="text-3xl sm:text-6xl">🛍️</span>
          }
          {/* Wishlist */}
          <button
            onClick={handleWishlist}
            className="absolute top-2 right-2 sm:top-3 sm:right-3 w-6 h-6 sm:w-8 sm:h-8 bg-white/90 backdrop-blur rounded-full flex items-center justify-center text-xs sm:text-base hover:scale-110 transition-transform shadow-sm"
          >
            {isWished ? '♥' : '♡'}
          </button>
          {hasDiscount && (
            <span className="absolute top-2 left-2 sm:top-3 sm:left-3 bg-red-500 text-white text-[8px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded-full">
              SALE
            </span>
          )}
          {product.stock <= 5 && product.stock > 0 && (
            <span className="absolute bottom-2 left-2 sm:bottom-3 sm:left-3 bg-amber-400/90 text-stone-900 text-[8px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded-full">
              Only {product.stock} left
            </span>
          )}
          {product.stock === 0 && (
            <div className="absolute inset-0 bg-white/60 flex items-center justify-center">
              <span className="text-[10px] sm:text-xs font-semibold text-stone-500 tracking-wide">Out of stock</span>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-2.5 sm:p-4">
          <p className="text-[9px] sm:text-[11px] text-stone-400 mb-0.5 sm:mb-1">{product.category}</p>
          <h3 className="font-serif text-sm sm:text-[17px] leading-snug mb-1 group-hover:text-amber-700 transition-colors truncate">
            {product.name}
          </h3>
          {product.avg_rating > 0 && (
            <p className="text-[9px] sm:text-[11px] text-stone-400 mb-1.5 sm:mb-2">
              {'★'.repeat(Math.round(product.avg_rating))} <span>({product.review_count})</span>
            </p>
          )}
          <div className="flex justify-between items-center pt-2 sm:pt-3 border-t border-stone-100">
            <div className="flex flex-wrap items-baseline gap-1 sm:gap-2">
              <span className="font-semibold text-sm sm:text-base md:text-[17px]">Rs. {product.price}</span>
              {hasDiscount && (
                <span className="text-[9px] sm:text-xs text-stone-400 line-through">Rs. {product.compare_price}</span>
              )}
            </div>
            <button
              onClick={handleAddToCart}
              disabled={product.stock === 0}
              className="text-[10px] sm:text-[12px] font-semibold bg-stone-900 text-amber-400 px-2 py-1 sm:px-3.5 sm:py-1.5 rounded-lg hover:bg-amber-400 hover:text-stone-900 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              + Add
            </button>
          </div>
        </div>
      </motion.article>
    </Link>
  );
}
