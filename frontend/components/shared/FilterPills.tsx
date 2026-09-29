'use client';

// ── Luxury FilterPills ────────────────────────────────────────────────────────

interface FilterPillsProps {
  options: string[];
  selected: string;
  onChange: (val: string) => void;
}

export function FilterPills({ options, selected, onChange }: FilterPillsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => (
        <button
          key={opt}
          onClick={() => onChange(opt)}
          className={`px-4 py-2 rounded-[2px] text-xs uppercase tracking-[0.14em] font-medium border transition-all duration-200 ${
            selected === opt
              ? 'bg-[#0E0F12] text-[#C5A059] border-[#0E0F12]'
              : 'bg-white text-stone-600 border-[#E6E1D8] hover:border-[#181716] hover:text-[#181716]'
          }`}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

// ── Luxury Pagination ─────────────────────────────────────────────────────────

interface PaginationProps {
  page: number;
  pages: number;
  onChange: (page: number) => void;
}

export function Pagination({ page, pages, onChange }: PaginationProps) {
  if (pages <= 1) return null;

  const getPageNumbers = (): (number | '...')[] => {
    if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
    if (page <= 4) return [1, 2, 3, 4, 5, '...', pages];
    if (page >= pages - 3) return [1, '...', pages - 4, pages - 3, pages - 2, pages - 1, pages];
    return [1, '...', page - 1, page, page + 1, '...', pages];
  };

  return (
    <div className="flex justify-center items-center gap-2 mt-12 pt-8 border-t border-[#E6E1D8]">
      <button
        disabled={page === 1}
        onClick={() => onChange(page - 1)}
        className="px-4 py-2 rounded-[2px] border border-[#E6E1D8] text-xs uppercase tracking-wider text-stone-600 font-medium disabled:opacity-30 hover:border-[#181716] transition-colors bg-white"
      >
        ← Prev
      </button>

      {getPageNumbers().map((p, i) =>
        p === '...' ? (
          <span key={`dots-${i}`} className="w-8 text-center text-stone-400 font-serif">
            …
          </span>
        ) : (
          <button
            key={p}
            onClick={() => onChange(p as number)}
            className={`w-9 h-9 rounded-[2px] text-xs font-serif transition-colors ${
              p === page
                ? 'bg-[#0E0F12] text-[#C5A059] font-bold'
                : 'border border-[#E6E1D8] bg-white hover:border-stone-400 text-stone-700'
            }`}
          >
            {p}
          </button>
        )
      )}

      <button
        disabled={page === pages}
        onClick={() => onChange(page + 1)}
        className="px-4 py-2 rounded-[2px] border border-[#E6E1D8] text-xs uppercase tracking-wider text-stone-600 font-medium disabled:opacity-30 hover:border-[#181716] transition-colors bg-white"
      >
        Next →
      </button>
    </div>
  );
}
