'use client';

interface Props {
  count?: number;
  variant?: 'card' | 'event';
}

export default function SectionSkeleton({ count = 4, variant = 'card' }: Props) {
  if (variant === 'event') {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
        {Array.from({ length: count }).map((_, i) => (
          <div
            key={i}
            className="bg-white border border-[#E6E1D8] rounded-[2px] p-5 flex flex-col justify-between h-56 animate-pulse"
          >
            <div className="flex justify-between items-start">
              <div className="bg-stone-200/60 rounded-[1px] w-12 h-14" />
              <div className="bg-stone-200/60 rounded-[1px] w-20 h-4" />
            </div>
            <div className="space-y-2 my-auto">
              <div className="bg-stone-200/60 h-5 w-3/4 rounded-[1px]" />
              <div className="bg-stone-200/60 h-3 w-1/2 rounded-[1px]" />
            </div>
            <div className="flex justify-between items-center pt-3 border-t border-[#F0ECE4]">
              <div className="bg-stone-200/60 h-4 w-16 rounded-[1px]" />
              <div className="bg-stone-200/60 h-4 w-12 rounded-[1px]" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="bg-white border border-[#E6E1D8] rounded-[2px] overflow-hidden animate-pulse flex flex-col"
        >
          <div className="aspect-[4/3] bg-stone-200/60" />
          <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="bg-stone-200/60 h-3 w-20 rounded-[1px]" />
              <div className="bg-stone-200/60 h-5 w-44 rounded-[1px]" />
              <div className="bg-stone-200/60 h-3 w-32 rounded-[1px]" />
            </div>
            <div className="flex justify-between items-center pt-3 border-t border-[#F0ECE4]">
              <div className="bg-stone-200/60 h-4 w-16 rounded-[1px]" />
              <div className="bg-stone-200/60 h-4 w-16 rounded-[1px]" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
