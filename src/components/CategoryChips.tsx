import { CATEGORIES } from '@/data/categories';
import type { CategoryFilter } from '@/types';

interface CategoryChipsProps {
  selected: CategoryFilter;
  counts: Record<CategoryFilter, number>;
  onSelect: (category: CategoryFilter) => void;
}

const OPTIONS: { id: CategoryFilter; label: string }[] = [
  { id: 'all', label: 'Todas' },
  ...CATEGORIES.map(({ id, label }) => ({ id, label })),
];

export function CategoryChips({ selected, counts, onSelect }: CategoryChipsProps) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Categorías">
      {OPTIONS.map(({ id, label }) => {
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
