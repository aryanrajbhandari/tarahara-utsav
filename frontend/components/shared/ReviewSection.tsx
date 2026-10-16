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
  const [mounted, setMounted] = useState(false);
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
    setMounted(true);
  }, []);

  useEffect(() => {
    loadReviews();
  }, [targetId, targetType]);

  async function loadReviews() {
    setLoading(true);
    try {
      const listRes = await reviewsApi.list(targetId, targetType);
      const list = listRes.data.data ?? [];
      setReviews(list);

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
      toast.success('Your guest reflection has been recorded.');
      setTitle('');
      setBody('');
      setRating(5);
      setShowForm(false);
      loadReviews();
    } catch (err: any) {
      const msg = err?.response?.data?.detail;
      if (err?.response?.status === 403) {
        toast.error('Only confirmed guests may author reviews for this experience.');
      } else if (err?.response?.status === 409) {
        toast.error('You have already submitted a review.');
      } else {
        toast.error(msg || 'Failed to submit review.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Header & Stats Overview */}
      <div>
        <span className="editorial-pretitle">Guest Testimonials</span>
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-4 mb-6">
          <h3 className="font-serif text-2xl sm:text-3xl font-light text-[#181716]">
            Reflections &amp; Verified Reviews
          </h3>
          {mounted && isAuthenticated && !showForm && (
            <button
              onClick={() => setShowForm(true)}
              className="text-xs uppercase tracking-[0.16em] font-semibold text-[#8A1F2D] hover:underline"
            >
              + Write a Guest Review
            </button>
          )}
        </div>

        {/* Rating Ledger Grid */}
        <div className="bg-[#FAF8F5] border border-[#E6E1D8] p-6 sm:p-8 rounded-[2px] grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          {/* Average Rating Block */}
          <div className="md:col-span-4 text-center md:border-r border-[#E6E1D8] pr-0 md:pr-6">
            <span className="font-serif text-5xl sm:text-6xl font-light text-[#181716] leading-none block">
              {average.toFixed(1)}
            </span>
            <div className="flex justify-center gap-1 my-2 text-lg text-[#C5A059]">
              {'★'.repeat(Math.round(average || 5))}
            </div>
            <p className="text-xs text-stone-500 font-light tracking-wide">
              Based on {total} verified guest {total === 1 ? 'review' : 'reviews'}
            </p>
          </div>

          {/* Breakdown Bars */}
          <div className="md:col-span-8 space-y-2 max-w-md">
            {[5, 4, 3, 2, 1].map((stars) => {
              const count = breakdown[String(stars)] || 0;
              const pct = total > 0 ? (count / total) * 100 : 0;
              return (
                <div key={stars} className="flex items-center gap-3 text-xs text-stone-600 font-light">
                  <span className="w-4 text-right">{stars}</span>
                  <span className="text-[#C5A059]">★</span>
                  <div className="flex-1 h-1.5 bg-[#E6E1D8] rounded-[1px] overflow-hidden">
                    <div
                      className="h-full bg-[#C5A059] transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-8 text-right text-stone-400 font-mono text-[11px]">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Review Submission Form */}
      <AnimatePresence>
        {showForm && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={handleSubmitReview}
            className="bg-white border border-[#E6E1D8] p-6 sm:p-8 rounded-[2px] space-y-5 overflow-hidden"
          >
            <div className="border-b border-[#F0ECE4] pb-3 flex justify-between items-center">
              <h4 className="font-serif text-xl font-light text-[#181716]">
                Author Your Guest Reflection
              </h4>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-stone-400 hover:text-stone-700 text-sm"
              >
                ✕
              </button>
            </div>

            <div>
              <label className="text-[10px] uppercase tracking-wider text-stone-400 font-semibold block mb-1.5">
                Rating
              </label>
              <div className="flex gap-2 text-2xl cursor-pointer">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    type="button"
                    key={s}
                    onMouseEnter={() => setHoveredRating(s)}
                    onMouseLeave={() => setHoveredRating(null)}
                    onClick={() => setRating(s)}
                    className={`transition-colors ${
                      s <= (hoveredRating ?? rating) ? 'text-[#C5A059]' : 'text-stone-300'
                    }`}
                  >
                    ★
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[10px] uppercase tracking-wider text-stone-400 font-semibold block mb-1.5">
                Title (Optional)
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="A title summarizing your experience"
                className="w-full border border-[#E6E1D8] rounded-[2px] px-3.5 py-2.5 text-xs text-[#181716] outline-none focus:border-[#C5A059]"
              />
            </div>

            <div>
              <label className="text-[10px] uppercase tracking-wider text-stone-400 font-semibold block mb-1.5">
                Detailed Reflection
              </label>
              <textarea
                rows={4}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Share your experience regarding service, atmosphere, and amenities…"
                className="w-full border border-[#E6E1D8] rounded-[2px] px-3.5 py-2.5 text-xs text-[#181716] outline-none focus:border-[#C5A059]"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="btn-resort-outline py-2.5 px-5 text-[10px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="btn-resort-primary py-2.5 px-6 text-[10px]"
              >
                {submitting ? 'Submitting…' : 'Publish Review →'}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Reviews List */}
      <div className="space-y-4">
        {reviews.length === 0 ? (
          <p className="text-stone-400 text-xs font-light py-8 text-center border-t border-[#F0ECE4]">
            No guest reflections published yet. Be among the first to share your experience.
          </p>
        ) : (
          reviews.map((r) => (
            <div
              key={r.id}
              className="p-5 sm:p-6 border border-[#F0ECE4] bg-white rounded-[2px] space-y-2 hover:border-[#E6E1D8] transition-colors"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-[#C5A059] text-sm">{'★'.repeat(r.rating)}</span>
                  {r.title && (
                    <span className="font-serif font-medium text-sm text-[#181716]">
                      {r.title}
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-stone-400 font-light">
                  {new Date(r.created_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </span>
              </div>
              <p className="text-stone-600 text-xs sm:text-sm font-light leading-relaxed">
                {r.body}
              </p>
              <p className="text-[10px] text-stone-400 uppercase tracking-widest pt-1">
                Verified Guest: {r.reviewer?.name || 'Discerning Guest'}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
