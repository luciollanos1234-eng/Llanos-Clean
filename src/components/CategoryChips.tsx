import type { Category, CategoryFilter } from '@/types';

interface CategoryChipsProps {
  selected: CategoryFilter;
  categories: Category[];
  counts: Record<CategoryFilter, number>;
  onSelect: (category: CategoryFilter) => void;
}

export function CategoryChips({ selected, categories, counts, onSelect }: CategoryChipsProps) {
  const options = [{ id: 'all' as const, label: 'Todas' }, ...categories];
  return (
    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap" role="group" aria-label="Categorías">
      {options.map(({ id, label }) => {
        const active = selected === id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(id)}
            className={`inline-flex min-h-11 w-full min-w-0 items-center justify-center gap-1 rounded-full border px-2 text-xs font-semibold leading-tight transition-colors sm:w-auto sm:px-4 sm:text-sm ${
              active
                ? 'border-brand bg-brand text-white'
                : 'border-field bg-white text-ink hover:bg-brand-soft dark:bg-slate-900'
            }`}
          >
            <span className="min-w-0">{label}</span>
            <span className="shrink-0 opacity-75">({counts[id] ?? 0})</span>
          </button>
        );
      })}
    </div>
  );
}
