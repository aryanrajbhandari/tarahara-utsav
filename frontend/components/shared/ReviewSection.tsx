'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuthStore } from '@/lib/stores';
import { reviewsApi } from '@/lib/api';

interface Review {
  id: string;
  rating: number;
  title?: string;
  body: string;
  created_at: string;
  reviewer: {
    name: string;
    avatar?: string;
  };
}

interface ReviewSectionProps {
  targetId: string;
  targetType: 'hotel' | 'event' | 'product';
}

export default function ReviewSection({ targetId, targetType }: ReviewSectionProps) {
  const { isAuthenticated } = useAuthStore();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Rating Stats
  const [average, setAverage] = useState(0);
  const [total, setTotal] = useState(0);
  const [breakdown, setBreakdown] = useState<Record<string, number>>({});

  // Review Form
  const [showForm, setShowForm] = useState(false);
  const [rating, setRating] = useState(5);
  const [hoveredRating, setHoveredRating] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadReviews();
  }, [targetId, targetType]);

  async function loadReviews() {
    setLoading(true);
    try {
      // Load list
      const listRes = await reviewsApi.list(targetId, targetType);
      setReviews(listRes.data.data ?? []);
      
      // Calculate summary stats locally based on approved reviews (or if API summary endpoint is available)
      const list = listRes.data.data ?? [];
      const sum = list.reduce((acc: number, curr: any) => acc + curr.rating, 0);
      const count = list.length;
      setTotal(count);
      setAverage(count > 0 ? Math.round((sum / count) * 10) / 10 : 0);
      
      const dist: Record<string, number> = { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 };
      list.forEach((r: any) => {
        const key = String(Math.floor(r.rating));
        if (dist[key] !== undefined) dist[key]++;
      });
      setBreakdown(dist);
    } catch (err) {
      console.error('Failed to load reviews', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) {
      return toast.error('Review description cannot be empty.');
    }
    setSubmitting(true);
    try {
      await reviewsApi.create({
        target_id: targetId,
        target_type: targetType,
        rating,
        title: title.trim() || undefined,
        body: body.trim(),
      });
      toast.success('Review submitted successfully!');
      setTitle('');
      setBody('');
      setRating(5);
      setShowForm(false);
      loadReviews(); // Reload reviews list & stats
    } catch (err: any) {
      const msg = err?.response?.data?.detail;
      if (err?.response?.status === 403) {
        toast.error('You must have booked or purchased this item to leave a review.');
      } else if (err?.response?.status === 409) {
        toast.error('You have already submitted a review for this item.');
      } else {
        toast.error(msg || 'Failed to submit review.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Summary Section */}
      <div className="bg-stone-50 rounded-3xl p-6 border border-stone-200/60">
        <h3 className="font-serif text-xl font-light mb-6">Customer Reviews</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-center">
          {/* Average block */}
          <div className="text-center md:border-r md:border-stone-200">
            <p className="text-5xl font-serif font-light text-stone-900">{average}</p>
            <div className="flex justify-center gap-1 my-2">
              {[1, 2, 3, 4, 5].map((s) => (
                <span key={s} className={`text-lg ${s <= Math.round(average) ? 'text-amber-400' : 'text-stone-300'}`}>★</span>
              ))}
            </div>
            <p className="text-xs text-stone-400 font-medium">Based on {total} reviews</p>
          </div>

          {/* Breakdown bars */}
          <div className="md:col-span-2 space-y-2.5 max-w-md mx-auto w-full">
            {[5, 4, 3, 2, 1].map((stars) => {
              const count = breakdown[String(stars)] || 0;
              const pct = total > 0 ? (count / total) * 100 : 0;
              return (
                <div key={stars} className="flex items-center gap-3 text-xs">
                  <span className="w-3 text-stone-400 font-medium">{stars}</span>
                  <span className="text-stone-300">★</span>
                  <div className="flex-1 h-2 bg-stone-200/70 rounded-full overflow-hidden">
                    <div className="h-full bg-amber-400 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="w-8 text-right text-stone-400 font-medium">{count}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Call to action */}
        {isAuthenticated && (
          <div className="mt-8 flex justify-center">
            <button
              onClick={() => setShowForm(!showForm)}
              className="bg-stone-900 text-amber-400 border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all font-semibold text-xs py-2.5 px-6 rounded-xl"
            >
              {showForm ? 'Cancel Review' : 'Write a Review'}
            </button>
          </div>
        )}
      </div>

      {/* Review Submission Form */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden bg-white border border-stone-200 rounded-3xl p-6 shadow-sm space-y-4"
          >
            <h4 className="font-serif text-lg font-light">Share your experience</h4>
            <form onSubmit={handleSubmitReview} className="space-y-4">
              {/* Star selector */}
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1.5">Rating *</label>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((s) => {
                    const active = (hoveredRating !== null ? s <= hoveredRating : s <= rating);
                    return (
                      <button
                        type="button"
                        key={s}
                        onClick={() => setRating(s)}
                        onMouseEnter={() => setHoveredRating(s)}
                        onMouseLeave={() => setHoveredRating(null)}
                        className={`text-2xl transition-transform hover:scale-110 ${
                          active ? 'text-amber-400' : 'text-stone-300'
                        }`}
                      >
                        ★
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Headline (Optional)</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Summarize your experience..."
                  className="w-full border border-stone-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-amber-400 transition"
                />
              </div>

              <div>
                <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Review Details *</label>
                <textarea
                  required
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  rows={4}
                  placeholder="What did you like or dislike? Help others make better choices."
                  className="w-full border border-stone-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-amber-400 transition"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="bg-stone-900 text-amber-400 border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all font-semibold text-xs py-2.5 px-6 rounded-xl disabled:opacity-40"
              >
                {submitting ? 'Submitting…' : 'Submit Review'}
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Review List */}
      <div className="space-y-4">
        {loading ? (
          <div className="space-y-4">
            {[1, 2].map(i => (
              <div key={i} className="bg-white border border-stone-200 rounded-2xl p-5 animate-pulse h-24" />
            ))}
          </div>
        ) : reviews.length === 0 ? (
          <div className="text-center py-10 text-stone-400 border border-dashed border-stone-200 rounded-2xl">
            <p className="text-sm">No reviews yet. Be the first to share your thoughts!</p>
          </div>
        ) : (
          <div className="space-y-4">
            {reviews.map((rev) => (
              <div key={rev.id} className="bg-white border border-stone-200 rounded-2xl p-5 shadow-sm space-y-3">
                <div className="flex justify-between items-start">
                  {/* User info */}
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 bg-amber-100 text-amber-800 rounded-full flex items-center justify-center font-semibold text-sm">
                      {rev.reviewer.name[0]}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-stone-800">{rev.reviewer.name}</p>
                      <p className="text-[10px] text-stone-400">{new Date(rev.created_at).toLocaleDateString()}</p>
                    </div>
                  </div>

                  {/* Stars */}
                  <div className="flex gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <span key={s} className={`text-sm ${s <= rev.rating ? 'text-amber-400' : 'text-stone-200'}`}>★</span>
                    ))}
                  </div>
                </div>

                {/* Review body */}
                <div>
                  {rev.title && <p className="font-semibold text-sm text-stone-850 mb-1">{rev.title}</p>}
                  <p className="text-stone-600 text-xs leading-relaxed">{rev.body}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
