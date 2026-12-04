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
    <div className="flex flex-wrap gap-2" role="group" aria-label="Categorías">
      {options.map(({ id, label }) => {
        const active = selected === id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(id)}
            className={`min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors ${
              active
                ? 'border-brand bg-brand text-white'
                : 'border-field bg-white text-ink hover:bg-brand-soft'
            }`}
          >
            {label} <span className="opacity-75">({counts[id] ?? 0})</span>
          </button>
        );
      })}
    </div>
  );
}
