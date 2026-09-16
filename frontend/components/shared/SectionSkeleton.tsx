'use client';

interface Props {
  count?:   number;
  variant?: 'card' | 'event';
}

export default function SectionSkeleton({ count = 4, variant = 'card' }: Props) {
  if (variant === 'event') {
    return (
      <div className="flex flex-col gap-3">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="bg-white border border-stone-200 rounded-2xl p-5 flex gap-4 animate-pulse">
            <div className="bg-stone-200 rounded-xl w-14 h-16 shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="bg-stone-200 h-3 w-20 rounded" />
              <div className="bg-stone-200 h-5 w-56 rounded" />
              <div className="bg-stone-200 h-3 w-40 rounded" />
            </div>
            <div className="shrink-0 space-y-2 flex flex-col items-end">
              <div className="bg-stone-200 h-5 w-12 rounded" />
              <div className="bg-stone-200 h-7 w-16 rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-white border border-stone-200 rounded-2xl overflow-hidden animate-pulse">
          <div className="h-48 bg-stone-200" />
          <div className="p-4 space-y-2.5">
            <div className="bg-stone-200 h-3 w-16 rounded" />
            <div className="bg-stone-200 h-5 w-36 rounded" />
            <div className="bg-stone-200 h-3 w-28 rounded" />
            <div className="flex justify-between pt-3 border-t border-stone-100">
              <div className="bg-stone-200 h-5 w-16 rounded" />
              <div className="bg-stone-200 h-4 w-20 rounded" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
