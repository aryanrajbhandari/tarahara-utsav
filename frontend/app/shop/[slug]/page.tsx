'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { productsApi } from '@/lib/api';
import { useCartStore } from '@/lib/stores';
import type { Product } from '@/types';
import ReviewSection from '@/components/shared/ReviewSection';

export default function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { addItem, toggleWishlist, wishlist } = useCartStore();

  const [product,  setProduct]  = useState<Product | null>(null);
  const [loading,  setLoading]  = useState(true);
  const [qty,      setQty]      = useState(1);
  const [activeImg, setActiveImg] = useState(0);

  useEffect(() => {
    productsApi.get(slug)
      .then((r) => setProduct(r.data))
      .catch(() => toast.error('Product not found'))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) return <div className="min-h-screen flex items-center justify-center"><div className="animate-pulse text-5xl">🛍️</div></div>;
  if (!product) return <div className="text-center py-20 pt-24">Product not found</div>;

  const prodId     = product.id || (product as any)._id || '';
  const isWished   = wishlist.includes(prodId);
  const hasDiscount = product.compare_price && product.compare_price > product.price;
  const discount   = hasDiscount ? Math.round((1 - product.price / product.compare_price!) * 100) : 0;

  function handleAddToCart() {
    if (!prodId) return;
    addItem({ id: prodId, name: product!.name, price: product!.price, quantity: qty, category: product!.category, image: product!.images?.[0] });
    toast.success(`${product!.name} × ${qty} added to cart`);
  }

  return (
    <div className="pt-[60px] max-w-7xl mx-auto px-6 py-12">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-14">
        {/* Images */}
        <div>
          <div className="bg-stone-50 rounded-3xl h-96 flex items-center justify-center overflow-hidden relative mb-3">
            {product.images?.length > 0
              ? <img src={product.images[activeImg]} alt={product.name} className="w-full h-full object-cover rounded-3xl" />
              : <span className="text-7xl">🛍️</span>
            }
            {hasDiscount && (
              <span className="absolute top-4 left-4 bg-red-500 text-white text-xs font-bold px-2.5 py-1 rounded-full">
                −{discount}%
              </span>
            )}
            <button onClick={() => prodId && toggleWishlist(prodId)}
              className="absolute top-4 right-4 w-10 h-10 bg-white rounded-full flex items-center justify-center text-lg shadow-md hover:scale-110 transition-transform">
              {isWished ? '♥' : '♡'}
            </button>
          </div>
          {product.images?.length > 1 && (
            <div className="flex gap-2">
              {product.images.map((img, i) => (
                <button key={i} onClick={() => setActiveImg(i)}
                  className={`w-16 h-16 rounded-xl overflow-hidden border-2 transition-all ${i === activeImg ? 'border-amber-400' : 'border-stone-200'}`}>
                  <img src={img} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details */}
        <div className="flex flex-col justify-center">
          <p className="text-xs font-semibold tracking-[2px] uppercase text-amber-600 mb-2">{product.category}</p>
          <h1 className="font-serif text-4xl font-light mb-3">{product.name}</h1>

          {product.avg_rating > 0 && (
            <div className="flex items-center gap-2 mb-4">
              <span className="text-amber-400">{'★'.repeat(Math.round(product.avg_rating))}</span>
              <span className="text-sm text-stone-400">{product.avg_rating} ({product.review_count} reviews)</span>
            </div>
          )}

          {/* Price */}
          <div className="flex items-baseline gap-3 mb-6">
            <span className="text-3xl font-semibold">Rs. {product.price}</span>
            {hasDiscount && <span className="text-lg text-stone-400 line-through">Rs. {product.compare_price}</span>}
          </div>

          <p className="text-stone-600 text-sm leading-relaxed mb-6">{product.description}</p>

          {/* Stock */}
          {product.stock <= 10 && product.stock > 0 && (
            <p className="text-amber-600 text-sm font-medium mb-4">⚠ Only {product.stock} left in stock</p>
          )}
          {product.stock === 0 && (
            <p className="text-red-500 text-sm font-medium mb-4">Out of stock</p>
          )}

          {/* Tags */}
          {product.tags?.length > 0 && (
            <div className="flex gap-2 flex-wrap mb-6">
              {product.tags.map((t) => <span key={t} className="bg-stone-100 text-stone-500 text-xs px-3 py-1 rounded-full">#{t}</span>)}
            </div>
          )}

          {/* Qty + Add */}
          <div className="flex gap-3 items-center mb-4">
            <div className="flex items-center gap-3 border border-stone-200 rounded-xl p-2.5">
              <button onClick={() => setQty(q => Math.max(1, q - 1))} className="w-8 h-8 rounded-lg bg-stone-100 font-bold hover:bg-stone-200">−</button>
              <span className="font-semibold w-8 text-center">{qty}</span>
              <button onClick={() => setQty(q => Math.min(product.stock, q + 1))} disabled={product.stock === 0}
                className="w-8 h-8 rounded-lg bg-stone-100 font-bold hover:bg-stone-200 disabled:opacity-40">+</button>
            </div>
            <button onClick={handleAddToCart} disabled={product.stock === 0}
              className="flex-1 bg-stone-900 text-amber-400 font-semibold py-3.5 rounded-xl border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all disabled:opacity-40 disabled:cursor-not-allowed">
              {product.stock === 0 ? 'Out of stock' : 'Add to cart'}
            </button>
          </div>

          <button onClick={() => toggleWishlist(product.id)}
            className="w-full border border-stone-200 text-stone-600 py-3 rounded-xl text-sm font-medium hover:bg-stone-50 transition-colors">
            {isWished ? '♥ Saved to wishlist' : '♡ Save to wishlist'}
          </button>
        </div>
      </div>

      {/* Reviews */}
      <div className="mt-16 border-t border-stone-200 pt-10">
        <ReviewSection targetId={product.id} targetType="product" />
      </div>
    </div>
  );
}
