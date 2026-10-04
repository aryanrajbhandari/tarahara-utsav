'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { adminApi } from '@/lib/api';

export default function AdminCMSPage() {
  const [hotels,   setHotels]   = useState<any[]>([]);
  const [events,   setEvents]   = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [loading,  setLoading]  = useState(true);

  useEffect(() => {
    Promise.all([
      adminApi.listHotels({ limit: 50 }),
      adminApi.listEvents({ limit: 50 }),
      adminApi.listProducts({ limit: 50 }),
    ]).then(([h, e, p]) => {
      setHotels(h.data.data ?? []);
      setEvents(e.data.data ?? []);
      setProducts(p.data.data ?? []);
    }).catch(err => {
      toast.error('Failed to load content for CMS.');
      console.error(err);
    }).finally(() => setLoading(false));
  }, []);

  async function toggleFeatured(target_type: string, target_id: string, is_featured: boolean) {
    try {
      await adminApi.toggleFeatured({
        target_id,
        target_type,
        is_featured
      });
      const update = (list: any[]) => list.map(x => {
        const xId = x.id ?? x._id;
        return xId === target_id ? { ...x, is_featured } : x;
      });
      if (target_type === 'hotel')   setHotels(update);
      if (target_type === 'event')   setEvents(update);
      if (target_type === 'product') setProducts(update);
      toast.success(`${is_featured ? 'Featured' : 'Unfeatured'} successfully`);
    } catch (err) {
      toast.error('Failed to update featured status.');
      console.error(err);
    }
  }

  function Section({ title, items, type, emoji }: { title: string; items: any[]; type: string; emoji: string }) {
    const featured   = items.filter(i => i.is_featured);
    return (
      <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="px-5 py-4 border-b border-stone-100 flex justify-between items-center bg-stone-50/50">
          <p className="font-semibold text-sm">{emoji} {title}</p>
          <span className="text-xs text-amber-600 font-semibold">{featured.length} featured</span>
        </div>
        <div className="p-5 space-y-2">
          {items.map(item => {
            const itemId = item.id ?? item._id;
            return (
              <motion.div key={itemId} layout
                className="flex justify-between items-center py-2.5 px-3 rounded-xl hover:bg-stone-50 transition-colors">
                <div>
                  <p className="text-sm font-medium">{item.name ?? item.title}</p>
                  {item.type     && <p className="text-xs text-stone-400 capitalize">{item.type}</p>}
                  {item.category && <p className="text-xs text-stone-400 capitalize">{item.category}</p>}
                  {item.venue    && <p className="text-xs text-stone-400 capitalize">{item.venue}</p>}
                </div>
                <button
                  onClick={() => toggleFeatured(type, itemId, !item.is_featured)}
                  className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition-all ${
                    item.is_featured
                      ? 'bg-amber-400 text-stone-900 hover:bg-amber-300'
                      : 'bg-stone-100 text-stone-500 hover:bg-stone-200'
                  }`}
                >
                  {item.is_featured ? '★ Featured' : '☆ Set featured'}
                </button>
              </motion.div>
            );
          })}
          {items.length === 0 && (
            <p className="text-stone-400 text-sm text-center py-4">No {title.toLowerCase()} found</p>
          )}
        </div>
      </div>
    );
  }

  if (loading) return (
    <div className="p-7 space-y-5">
      {[1,2,3].map(i => <div key={i} className="animate-pulse bg-white rounded-2xl h-48 border border-stone-200" />)}
    </div>
  );

  const totalFeatured = hotels.filter(h => h.is_featured).length +
                        events.filter(e => e.is_featured).length +
                        products.filter(p => p.is_featured).length;

  return (
    <div className="p-7 space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-light">CMS — Featured Content</h1>
        <p className="text-stone-400 text-xs mt-1">Control what appears in homepage featured sections</p>
      </div>

      {/* Live preview strip */}
      <div className="bg-stone-900 rounded-2xl p-5 shadow-inner">
        <p className="text-xs font-semibold uppercase tracking-wide text-amber-400 mb-3">Currently featured</p>
        <div className="flex flex-wrap gap-2">
          {[...hotels.filter(h => h.is_featured).map(h => ({ label: h.name, type: 'Party Palace' })),
            ...events.filter(e => e.is_featured).map(e => ({ label: e.title, type: 'Event' })),
            ...products.filter(p => p.is_featured).map(p => ({ label: p.name, type: 'Product' })),
          ].map((item, i) => (
            <span key={i} className="bg-white/10 text-white text-xs px-3 py-1.5 rounded-full">
              <span className="text-amber-400 mr-1">{item.type}</span>{item.label}
            </span>
          ))}
          {totalFeatured === 0 && (
            <p className="text-white/30 text-sm">Nothing featured yet</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6">
        <Section title="Party Palaces & Celebration Venues" items={hotels} type="hotel" emoji="🏛️" />
        <Section title="Events & Festivals" items={events} type="event" emoji="🎟️" />
        <Section title="Products & Crafts" items={products} type="product" emoji="📦" />
      </div>
    </div>
  );
}
