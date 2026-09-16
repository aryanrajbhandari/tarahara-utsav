'use client';

// ── FilterPills ───────────────────────────────────────────────────────────────

interface FilterPillsProps {
  options:  string[];
  selected: string;
  onChange: (val: string) => void;
}

export function FilterPills({ options, selected, onChange }: FilterPillsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(opt => (
        <button
          key={opt}
          onClick={() => onChange(opt)}
          className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-all ${
            selected === opt
              ? 'bg-stone-900 text-amber-400 border-stone-900'
              : 'bg-white text-stone-500 border-stone-200 hover:border-stone-400 hover:text-stone-700'
          }`}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}


// ── Pagination ────────────────────────────────────────────────────────────────

interface PaginationProps {
  page:     number;
  pages:    number;
  onChange: (page: number) => void;
}

export function Pagination({ page, pages, onChange }: PaginationProps) {
  if (pages <= 1) return null;

  // Show at most 7 page buttons, with ellipsis logic
  const getPageNumbers = (): (number | '...')[] => {
    if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
    if (page <= 4)  return [1, 2, 3, 4, 5, '...', pages];
    if (page >= pages - 3) return [1, '...', pages-4, pages-3, pages-2, pages-1, pages];
    return [1, '...', page-1, page, page+1, '...', pages];
  };

  return (
    <div className="flex justify-center items-center gap-1.5 mt-10">
      <button
        disabled={page === 1}
        onClick={() => onChange(page - 1)}
        className="px-4 py-2 rounded-xl border border-stone-200 text-sm font-medium disabled:opacity-40 hover:bg-stone-50 transition-colors"
      >
        ← Prev
      </button>

      {getPageNumbers().map((p, i) =>
        p === '...' ? (
          <span key={`dots-${i}`} className="w-9 text-center text-stone-400">…</span>
        ) : (
          <button
            key={p}
            onClick={() => onChange(p as number)}
            className={`w-9 h-9 rounded-xl text-sm font-medium transition-all ${
              p === page
                ? 'bg-stone-900 text-amber-400'
                : 'border border-stone-200 hover:bg-stone-50 text-stone-600'
            }`}
          >
            {p}
          </button>
        )
      )}

      <button
        disabled={page === pages}
        onClick={() => onChange(page + 1)}
        className="px-4 py-2 rounded-xl border border-stone-200 text-sm font-medium disabled:opacity-40 hover:bg-stone-50 transition-colors"
      >
        Next →
      </button>
    </div>
  );
}
