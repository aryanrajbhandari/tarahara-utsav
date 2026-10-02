'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { productsApi } from '@/lib/api';
import { useCartStore } from '@/lib/stores';
import type { Product } from '@/types';
import ReviewSection from '@/components/shared/ReviewSection';
import Link from 'next/link';

export default function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { addItem, toggleWishlist, wishlist } = useCartStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState(1);
  const [activeImg, setActiveImg] = useState(0);

  useEffect(() => {
    productsApi
      .get(slug)
      .then((r) => setProduct(r.data))
      .catch(() => toast.error('Product not found'))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF8F5]">
        <div className="animate-pulse text-stone-400 font-serif text-2xl">
          Curating Boutique Display…
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAF8F5] text-center px-6">
        <h1 className="font-serif text-3xl font-light mb-4">Item Not Found in Collection</h1>
        <Link href="/shop" className="btn-resort-outline">
          Return to Boutique
        </Link>
      </div>
    );
  }

  const prodId = product.id || (product as any)._id || '';
  const isWished = wishlist.includes(prodId);
  const hasDiscount = product.compare_price && product.compare_price > product.price;
  const discount = hasDiscount ? Math.round((1 - product.price / product.compare_price!) * 100) : 0;

  function handleAddToCart() {
    if (!prodId) return;
    addItem({
      id: prodId,
      name: product!.name,
      price: product!.price,
      quantity: qty,
      category: product!.category,
      image: product!.images?.[0],
    });
    toast.success(`${product!.name} × ${qty} placed in your shopping bag`);
  }

  return (
    <div className="pt-28 min-h-screen bg-[#FAF8F5]">
      <div className="max-w-7xl mx-auto px-6 sm:px-8 py-12">
        {/* Breadcrumb */}
        <div className="text-[10px] uppercase tracking-[0.2em] text-stone-400 font-light mb-8 flex items-center gap-2">
          <Link href="/" className="hover:text-stone-800 transition-colors">Home</Link>
          <span>/</span>
          <Link href="/shop" className="hover:text-stone-800 transition-colors">Boutique</Link>
          <span>/</span>
          <span className="text-[#A07840]">{product.category}</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
          {/* Images Section (Left 7 Cols) */}
          <div className="lg:col-span-7 space-y-4">
            <div className="aspect-[4/3] bg-white border border-[#E6E1D8] rounded-[2px] overflow-hidden relative flex items-center justify-center shadow-editorial">
              {product.images?.length > 0 ? (
                <img
                  src={product.images[activeImg]}
                  alt={product.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-6xl text-stone-300">🛍️</span>
              )}

              {hasDiscount && (
                <span className="absolute top-4 left-4 bg-[#8A1F2D] text-white text-[9px] uppercase tracking-wider font-semibold px-2.5 py-1 rounded-[1px]">
                  Special Privilege −{discount}%
                </span>
              )}

              <button
                onClick={() => prodId && toggleWishlist(prodId)}
                aria-label="Wishlist"
                className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/90 backdrop-blur-sm border border-[#E6E1D8] flex items-center justify-center text-sm shadow-sm hover:border-[#8A1F2D] hover:text-[#8A1F2D] transition-colors"
              >
                {isWished ? '♥' : '♡'}
              </button>
            </div>

            {/* Thumbnail carousel */}
            {product.images?.length > 1 && (
              <div className="flex gap-3">
                {product.images.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImg(i)}
                    className={`w-20 h-20 bg-white rounded-[2px] border overflow-hidden transition-all ${
                      i === activeImg ? 'border-[#C5A059] opacity-100' : 'border-[#E6E1D8] opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Details Section (Right 5 Cols) */}
          <div className="lg:col-span-5 flex flex-col justify-start space-y-6">
            <div>
              <span className="editorial-pretitle">{product.category}</span>
              <h1 className="font-serif text-3xl sm:text-4xl font-light text-[#181716] leading-tight mb-3">
                {product.name}
              </h1>

              {product.avg_rating > 0 && (
                <div className="flex items-center gap-2 text-xs text-stone-500 mb-4">
                  <span className="text-[#C5A059]">{'★'.repeat(Math.round(product.avg_rating))}</span>
                  <span>{product.avg_rating} ({product.review_count} verified reflections)</span>
                </div>
              )}

              {/* Price */}
              <div className="flex items-baseline gap-3 py-3 border-y border-[#E6E1D8] my-4">
                <span className="font-serif text-3xl font-medium text-[#181716]">
                  Rs. {product.price.toLocaleString()}
                </span>
                {hasDiscount && (
                  <span className="text-base text-stone-400 line-through font-light">
                    Rs. {product.compare_price?.toLocaleString()}
                  </span>
                )}
              </div>
            </div>

            {/* Description */}
            <p className="text-stone-600 text-sm font-light leading-relaxed whitespace-pre-line">
              {product.description}
            </p>

            {/* Stock status */}
            {product.stock <= 10 && product.stock > 0 && (
              <p className="text-[#A07840] text-xs uppercase tracking-wider font-medium">
                ✦ Limited Edition: Only {product.stock} items remaining
              </p>
            )}
            {product.stock === 0 && (
              <p className="text-[#8A1F2D] text-xs uppercase tracking-wider font-semibold">
                Sold Out — Notify when restocked
              </p>
            )}

            {/* Add to bag bar */}
            <div className="space-y-3 pt-2">
              <div className="flex gap-3 items-center">
                <div className="flex items-center border border-[#E6E1D8] bg-white rounded-[2px]">
                  <button
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="w-10 h-11 text-stone-600 hover:text-black font-mono"
                  >
                    −
                  </button>
                  <span className="w-10 text-center font-mono text-sm">{qty}</span>
                  <button
                    onClick={() => setQty((q) => Math.min(product.stock, q + 1))}
                    disabled={product.stock === 0}
                    className="w-10 h-11 text-stone-600 hover:text-black font-mono disabled:opacity-30"
                  >
                    +
                  </button>
                </div>

                <button
                  onClick={handleAddToCart}
                  disabled={product.stock === 0}
                  className="flex-1 btn-resort-primary py-3.5 text-xs text-center disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {product.stock === 0 ? 'Currently Unavailable' : 'Add to Shopping Bag →'}
                </button>
              </div>

              <button
                onClick={() => toggleWishlist(product.id)}
                className="w-full btn-resort-outline py-2.5 text-xs text-center"
              >
                {isWished ? '♥ Saved to Wishlist' : '♡ Add to Private Wishlist'}
              </button>
            </div>

            {/* Provenance note */}
            <div className="border-t border-[#F0ECE4] pt-4 text-[11px] text-stone-500 font-light space-y-1">
              <p>✦ Complimentary gift packaging on request</p>
              <p>✦ Nationwide insured delivery across Nepal</p>
            </div>
          </div>
        </div>

        {/* Reviews Section */}
        <div className="mt-20 pt-12 border-t border-[#E6E1D8]">
          <ReviewSection targetId={product.id} targetType="product" />
        </div>
      </div>
    </div>
  );
}
