import type { SortKey } from '@/types';

interface CatalogToolbarProps {
  heading: string;
  resultCount: number;
  sort: SortKey;
  onSortChange: (sort: SortKey) => void;
}

export function CatalogToolbar({ heading, resultCount, sort, onSortChange }: CatalogToolbarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-display text-[26px] font-semibold">
        {heading} <span className="text-[15px] font-medium text-muted">· {resultCount} resultados</span>
      </h2>
      <div className="flex min-w-0 items-center gap-2">
        <label htmlFor="sort" className="text-sm text-strong">
          Ordenar por
        </label>
        <select
          id="sort"
          value={sort}
          onChange={(event) => onSortChange(event.target.value as SortKey)}
          className="h-11 min-w-0 flex-1 rounded-[10px] border border-field bg-white px-3 text-sm text-ink dark:bg-slate-900"
        >
          <option value="featured">Destacados</option>
          <option value="price-asc">Precio: menor a mayor</option>
          <option value="price-desc">Precio: mayor a menor</option>
          <option value="name">Nombre: A–Z</option>
        </select>
      </div>
    </div>
  );
}
