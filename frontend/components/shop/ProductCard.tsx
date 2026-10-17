'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { useCartStore } from '@/lib/stores';
import type { Product } from '@/types';

export default function ProductCard({ product }: { product: Product; index?: number }) {
  const { addItem, toggleWishlist, wishlist } = useCartStore();
  const prodId = product.id || (product as any)._id || '';
  const isWished = wishlist.includes(prodId);
  const hasDiscount = product.compare_price && product.compare_price > product.price;

  function handleAddToCart(e: React.MouseEvent) {
    e.preventDefault();
    if (!prodId) return;
    addItem({
      id: prodId,
      name: product.name,
      price: product.price,
      quantity: 1,
      category: product.category,
      image: product.images?.[0],
    });
    toast.success(`${product.name} added to cart`);
  }

  function handleWishlist(e: React.MouseEvent) {
    e.preventDefault();
    if (!prodId) return;
    toggleWishlist(prodId);
    toast(isWished ? 'Removed from wishlist' : 'Saved to wishlist');
  }

  return (
    <Link href={`/shop/${product.slug}`} className="block h-full group">
      <article className="bg-white border border-[#E6E1D8] hover:border-[#C5A059]/70 transition-all duration-300 rounded-[2px] overflow-hidden flex flex-col h-full shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-[0_15px_30px_rgba(0,0,0,0.08)]">
        {/* Fixed Aspect Ratio: 4/5 Container */}
        <div className="relative aspect-[4/5] w-full bg-[#FAF8F5] overflow-hidden flex items-center justify-center">
          {product.images?.[0] ? (
            <motion.img
              src={product.images[0]}
              alt={product.name}
              className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
          ) : (
            <span className="text-4xl text-stone-300 font-serif">🛍️</span>
          )}

          {/* Wishlist Heart */}
          <button
            onClick={handleWishlist}
            aria-label="Save to wishlist"
            className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-white/90 backdrop-blur-sm border border-[#E6E1D8] flex items-center justify-center text-xs hover:border-[#8A1F2D] text-stone-600 hover:text-[#8A1F2D] transition-all shadow-sm"
          >
            {isWished ? '♥' : '♡'}
          </button>

          {/* Badges */}
          <div className="absolute top-2.5 left-2.5 flex flex-col gap-1">
            {hasDiscount && (
              <span className="bg-[#8A1F2D] text-white text-[8px] sm:text-[9px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded-[1px]">
                Sale
              </span>
            )}
            {product.stock <= 5 && product.stock > 0 && (
              <span className="bg-[#0E0F12]/80 text-[#DFBF7A] text-[8px] sm:text-[9px] font-medium tracking-wider uppercase px-2 py-0.5 rounded-[1px]">
                Low Stock ({product.stock})
              </span>
            )}
          </div>

          {product.stock === 0 && (
            <div className="absolute inset-0 bg-[#0E0F12]/60 backdrop-blur-[1px] flex items-center justify-center">
              <span className="text-xs uppercase tracking-[0.2em] font-medium text-white border border-white/20 px-3 py-1 bg-black/40">
                Out of Stock
              </span>
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="p-2.5 sm:p-4 flex flex-col justify-between flex-1 bg-white">
          <div>
            <span className="text-[8px] sm:text-[10px] tracking-[0.18em] sm:tracking-[0.2em] uppercase text-[#A07840] font-medium block mb-0.5 sm:mb-1">
              {product.category}
            </span>
            <h3 className="font-serif text-xs sm:text-base font-normal text-[#181716] group-hover:text-[#8A1F2D] transition-colors duration-200 line-clamp-1 mb-1">
              {product.name}
            </h3>

            {product.avg_rating > 0 && (
              <div className="flex items-center gap-1 text-[9px] sm:text-[11px] text-stone-400 mb-1.5 sm:mb-2">
                <span className="text-[#C5A059]">{'★'.repeat(Math.round(product.avg_rating))}</span>
                <span>({product.review_count})</span>
              </div>
            )}
          </div>

          <div className="pt-2 sm:pt-2.5 border-t border-[#F0ECE4] flex items-center justify-between gap-1.5 mt-auto">
            <div className="flex flex-col min-w-0">
              <span className="font-serif text-xs sm:text-base font-medium text-[#181716] whitespace-nowrap">
                NPR {product.price.toLocaleString()}
              </span>
              {hasDiscount && (
                <span className="text-[9px] sm:text-[11px] text-stone-400 line-through whitespace-nowrap -mt-0.5 sm:mt-0">
                  NPR {product.compare_price?.toLocaleString()}
                </span>
              )}
            </div>

            <button
              onClick={handleAddToCart}
              disabled={product.stock === 0}
              className="text-[9px] sm:text-[10px] font-semibold tracking-[0.1em] sm:tracking-[0.12em] uppercase bg-[#0E0F12] text-[#C5A059] hover:bg-[#8A1F2D] hover:text-white px-2 py-1.5 sm:px-2.5 sm:py-1.5 rounded-[2px] transition-colors duration-200 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              + Cart
            </button>
          </div>
        </div>
      </article>
    </Link>
  );
}
