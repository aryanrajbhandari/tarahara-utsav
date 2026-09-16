'use client';

import { useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { productsApi } from '@/lib/api';
import type { Product } from '@/types';
import ProductCard from '@/components/shop/ProductCard';
import SectionSkeleton from '@/components/shared/SectionSkeleton';

const SORT_OPTS = [
  { label: 'Newest',          value: 'created_at' },
  { label: 'Price: Low–High', value: 'price_asc'  },
  { label: 'Price: High–Low', value: 'price_desc' },
  { label: 'Top Rated',       value: 'avg_rating' },
];

export default function ShopPage() {
  const [products,  setProducts]  = useState<Product[]>([]);
  const [cats,      setCats]      = useState<string[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [selCat,    setSelCat]    = useState('All');
  const [sort,      setSort]      = useState('created_at');
  const [search,    setSearch]    = useState('');
  const [minPrice,  setMinPrice]  = useState('');
  const [maxPrice,  setMaxPrice]  = useState('');
  const [page,      setPage]      = useState(1);
  const [total,     setTotal]     = useState(0);
  const LIMIT = 12;

  // Load categories once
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
      if (search)    params.search    = search;
      if (minPrice)  params.min_price = minPrice;
      if (maxPrice)  params.max_price = maxPrice;
      const r = await productsApi.list(params);
      setProducts(r.data.data ?? []);
      setTotal(r.data.total ?? 0);
    } finally { setLoading(false); }
  }, [selCat, sort, search, minPrice, maxPrice, page]);

  useEffect(() => { fetch(); }, [fetch]);

  const pages = Math.ceil(total / LIMIT);

  return (
    <>
      <div className="bg-stone-900 pt-20 pb-10 px-6">
        <div className="max-w-7xl mx-auto">
          <p className="text-[11px] font-semibold tracking-[3px] uppercase text-amber-400 mb-3">Curated Collection</p>
          <h1 className="font-serif text-5xl font-light text-white">Premium products</h1>
          {total > 0 && <p className="text-white/40 text-sm mt-2">{total} items</p>}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Sidebar filters */}
        <aside className="lg:col-span-1">
          <div className="bg-white border border-stone-200 rounded-2xl p-5 sticky top-20">
            <p className="font-semibold text-sm mb-4">Filters</p>

            {/* Search */}
            <div className="mb-5">
              <label className="text-[11px] font-semibold uppercase tracking-wide text-stone-400 block mb-1.5">Search</label>
              <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search products…"
                className="w-full border border-stone-200 rounded-xl px-3 py-2 text-sm outline-none focus:border-amber-400 transition" />
            </div>

            {/* Category */}
            <div className="mb-5">
              <label className="text-[11px] font-semibold uppercase tracking-wide text-stone-400 block mb-2">Category</label>
              <div className="space-y-1">
                {cats.map((c) => (
                  <button key={c} onClick={() => { setSelCat(c); setPage(1); }}
                    className={`w-full text-left px-3 py-1.5 rounded-lg text-sm transition-colors ${
                      selCat === c ? 'bg-stone-900 text-amber-400' : 'text-stone-600 hover:bg-stone-50'
                    }`}>
                    {c}
                  </button>
                ))}
              </div>
            </div>

            {/* Price range */}
            <div className="mb-5">
              <label className="text-[11px] font-semibold uppercase tracking-wide text-stone-400 block mb-2">Price range</label>
              <div className="flex gap-2">
                <input value={minPrice} onChange={(e) => { setMinPrice(e.target.value); setPage(1); }}
                  placeholder="Min" type="number"
                  className="w-full border border-stone-200 rounded-xl px-3 py-2 text-sm outline-none focus:border-amber-400 transition" />
                <input value={maxPrice} onChange={(e) => { setMaxPrice(e.target.value); setPage(1); }}
                  placeholder="Max" type="number"
                  className="w-full border border-stone-200 rounded-xl px-3 py-2 text-sm outline-none focus:border-amber-400 transition" />
              </div>
            </div>

            <button onClick={() => { setSelCat('All'); setSearch(''); setMinPrice(''); setMaxPrice(''); setPage(1); }}
              className="w-full text-sm text-stone-400 hover:text-stone-700 py-2 border border-dashed border-stone-200 rounded-xl transition-colors">
              Clear filters
            </button>
          </div>
        </aside>

        {/* Product grid */}
        <div className="lg:col-span-3">
          {/* Sort bar */}
          <div className="flex justify-between items-center mb-5">
            <p className="text-sm text-stone-500">{total} products</p>
            <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}
              className="border border-stone-200 rounded-xl px-3 py-1.5 text-sm outline-none cursor-pointer bg-white">
              {SORT_OPTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>

          {loading ? (
            <SectionSkeleton count={9} />
          ) : products.length === 0 ? (
            <div className="text-center py-20 text-stone-400 col-span-3">
              <p className="text-4xl mb-4">🛍️</p>
              <p className="font-serif text-lg">No products found</p>
              <p className="text-sm mt-1">Try different filters</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-5">
              {products.map((p, i) => (
                <motion.div key={p.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                  <ProductCard product={p} index={i} />
                </motion.div>
              ))}
            </div>
          )}

          {pages > 1 && (
            <div className="flex justify-center gap-2 mt-10">
              <button disabled={page === 1} onClick={() => setPage(p => p - 1)}
                className="px-4 py-2 rounded-lg border text-sm disabled:opacity-40 hover:bg-stone-50">← Prev</button>
              {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
                <button key={p} onClick={() => setPage(p)}
                  className={`w-9 h-9 rounded-lg text-sm font-medium ${p === page ? 'bg-stone-900 text-amber-400' : 'border hover:bg-stone-50'}`}>
                  {p}
                </button>
              ))}
              <button disabled={page === pages} onClick={() => setPage(p => p + 1)}
                className="px-4 py-2 rounded-lg border text-sm disabled:opacity-40 hover:bg-stone-50">Next →</button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
