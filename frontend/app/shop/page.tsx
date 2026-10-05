'use client';

import { useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { productsApi } from '@/lib/api';
import type { Product } from '@/types';
import ProductCard from '@/components/shop/ProductCard';
import SectionSkeleton from '@/components/shared/SectionSkeleton';
import AdSenseUnit from '@/components/ads/AdSenseUnit';

const SORT_OPTS = [
  { label: 'Featured & Newest', value: 'created_at' },
  { label: 'Price: Low to High', value: 'price_asc' },
  { label: 'Price: High to Low', value: 'price_desc' },
  { label: 'Highest Rated', value: 'avg_rating' },
];

export default function ShopPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [cats, setCats] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [selCat, setSelCat] = useState('All');
  const [sort, setSort] = useState('created_at');
  const [search, setSearch] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const LIMIT = 12;

  useEffect(() => {
    productsApi.categories().then((r) =>
      setCats(['All', ...r.data.categories.map((c: any) => c.name)])
    );
  }, []);

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, unknown> = { page, limit: LIMIT, sort };
      if (selCat !== 'All') params.category = selCat;
      if (search) params.search = search;
      if (minPrice) params.min_price = minPrice;
      if (maxPrice) params.max_price = maxPrice;
      const r = await productsApi.list(params);
      setProducts(r.data.data ?? []);
      setTotal(r.data.total ?? 0);
    } finally {
      setLoading(false);
    }
  }, [selCat, sort, search, minPrice, maxPrice, page]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  const pages = Math.ceil(total / LIMIT);

  return (
    <div className="min-h-screen bg-[#FAF8F5]">
      {/* ── Editorial Header ─────────────────────────────────────────────── */}
      <div className="bg-[#0E0F12] pt-32 pb-16 sm:pb-20 px-6 sm:px-8 border-b border-white/10 relative overflow-hidden">
        <div className="absolute inset-0 opacity-15 pointer-events-none">
          <img
            src="https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=2000&q=80"
            alt=""
            className="w-full h-full object-cover"
          />
        </div>
        <div className="relative z-10 max-w-7xl mx-auto">
          <span className="text-[10px] sm:text-[11px] font-semibold tracking-[0.25em] uppercase text-[#DFBF7A] mb-3 block">
            The Resort Boutique
          </span>
          <h1 className="font-serif text-4xl sm:text-6xl font-light text-white leading-tight">
            Artisanal Goods &amp; Curated Treasures
          </h1>
          <p className="text-white/60 text-sm sm:text-base font-light mt-3 max-w-2xl leading-relaxed">
            Sourced directly from Himalayan cooperatives, regional master weavers, and independent craftspeople across Nepal.
          </p>
          {total > 0 && (
            <p className="text-[#C5A059] text-xs uppercase tracking-widest mt-4 font-medium">
              {total} {total === 1 ? 'Curated Item' : 'Bespoke Items Catalogued'}
            </p>
          )}
        </div>
      </div>

      {/* ── Main Layout: Filters Sidebar + Products Grid ─────────────────── */}
      <div className="max-w-7xl mx-auto px-6 sm:px-8 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Sidebar Filters */}
        <aside className="lg:col-span-3">
          <div className="bg-white border border-[#E6E1D8] p-6 rounded-[2px] sticky top-28 space-y-6 shadow-sm">
            <div className="border-b border-[#F0ECE4] pb-3 flex justify-between items-center">
              <span className="text-xs uppercase tracking-[0.18em] font-semibold text-[#181716]">
                Refine Selection
              </span>
              <button
                onClick={() => {
                  setSelCat('All');
                  setSearch('');
                  setMinPrice('');
                  setMaxPrice('');
                  setPage(1);
                }}
                className="text-[10px] uppercase tracking-wider text-stone-400 hover:text-stone-800 underline"
              >
                Reset
              </button>
            </div>

            {/* Keyword Search */}
            <div>
              <label className="text-[10px] uppercase tracking-wider text-stone-500 font-semibold block mb-1.5">
                Keyword Search
              </label>
              <input
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search boutique items…"
                className="w-full border border-[#E6E1D8] rounded-[2px] px-3 py-2 text-xs outline-none focus:border-[#C5A059] bg-[#FAF8F5]/50"
              />
            </div>

            {/* Categories */}
            <div>
              <label className="text-[10px] uppercase tracking-wider text-stone-500 font-semibold block mb-2">
                Department
              </label>
              <div className="space-y-1">
                {cats.map((c) => (
                  <button
                    key={c}
                    onClick={() => { setSelCat(c); setPage(1); }}
                    className={`w-full text-left px-3 py-2 text-xs tracking-wide transition-colors rounded-[2px] flex justify-between items-center ${
                      selCat === c
                        ? 'bg-[#0E0F12] text-[#C5A059] font-medium'
                        : 'text-stone-600 hover:bg-[#FAF8F5]'
                    }`}
                  >
                    <span>{c}</span>
                    {selCat === c && <span className="text-[10px]">✓</span>}
                  </button>
                ))}
              </div>
            </div>

            {/* Price Filter */}
            <div>
              <label className="text-[10px] uppercase tracking-wider text-stone-500 font-semibold block mb-2">
                Price Ceiling (Rs.)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  placeholder="Min"
                  value={minPrice}
                  onChange={(e) => { setMinPrice(e.target.value); setPage(1); }}
                  className="w-full border border-[#E6E1D8] rounded-[2px] px-2.5 py-1.5 text-xs outline-none focus:border-[#C5A059] bg-[#FAF8F5]/50"
                />
                <input
                  type="number"
                  placeholder="Max"
                  value={maxPrice}
                  onChange={(e) => { setMaxPrice(e.target.value); setPage(1); }}
                  className="w-full border border-[#E6E1D8] rounded-[2px] px-2.5 py-1.5 text-xs outline-none focus:border-[#C5A059] bg-[#FAF8F5]/50"
                />
              </div>
            </div>
          </div>
        </aside>

        {/* Product Grid Area */}
        <div className="lg:col-span-9 space-y-8">
          {/* Top Sort Bar */}
          <div className="flex justify-between items-center pb-4 border-b border-[#E6E1D8]">
            <p className="text-xs text-stone-500 font-light">
              Showing {products.length} of {total} items
            </p>
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase tracking-wider text-stone-400 font-light">Sort:</span>
              <select
                value={sort}
                onChange={(e) => { setSort(e.target.value); setPage(1); }}
                className="border border-[#E6E1D8] rounded-[2px] px-3 py-1.5 text-xs font-sans outline-none cursor-pointer bg-white text-[#181716]"
              >
                {SORT_OPTS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <SectionSkeleton count={9} />
          ) : products.length === 0 ? (
            <div className="text-center py-24 bg-white border border-[#E6E1D8] rounded-[2px]">
              <p className="font-serif text-3xl text-stone-400 font-light mb-2">No boutique treasures found</p>
              <p className="text-xs text-stone-500 font-light mb-6">Try clearing or adjusting your search parameters</p>
              <button
                onClick={() => { setSelCat('All'); setSearch(''); setMinPrice(''); setMaxPrice(''); setPage(1); }}
                className="btn-resort-outline"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6 sm:gap-8">
              {products.map((p, i) => (
                <motion.div
                  key={p.id}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03, duration: 0.5 }}
                >
                  <ProductCard product={p} index={i} />
                </motion.div>
              ))}
            </div>
          )}

          {/* In-feed Display Unit */}
          {products.length > 0 && (
            <AdSenseUnit
              slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_SHOP_INFEED}
              format="auto"
              className="my-8"
            />
          )}

          {/* Pagination */}
          {pages > 1 && (
            <div className="flex justify-center items-center gap-2 mt-16 pt-8 border-t border-[#E6E1D8]">
              <button
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-4 py-2 border border-[#E6E1D8] text-xs uppercase tracking-wider text-stone-600 disabled:opacity-30 hover:border-[#181716] transition-colors rounded-[2px] bg-white"
              >
                ← Prev
              </button>
              {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={`w-9 h-9 text-xs font-serif transition-colors rounded-[2px] ${
                    p === page
                      ? 'bg-[#0E0F12] text-[#C5A059] font-bold'
                      : 'bg-white border border-[#E6E1D8] text-stone-700 hover:border-stone-400'
                  }`}
                >
                  {p}
                </button>
              ))}
              <button
                disabled={page === pages}
                onClick={() => setPage((p) => p + 1)}
                className="px-4 py-2 border border-[#E6E1D8] text-xs uppercase tracking-wider text-stone-600 disabled:opacity-30 hover:border-[#181716] transition-colors rounded-[2px] bg-white"
              >
                Next →
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
