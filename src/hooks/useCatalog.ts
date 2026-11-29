import { useMemo, useState } from 'react';
import { filterAndSort } from '@/lib/catalog';
import type { CategoryFilter, Product, SortKey } from '@/types';

export function useCatalog(products: Product[]) {
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('featured');

  const counts = useMemo(() => {
    const result: Record<string, number> = { all: products.length };
    for (const product of products) {
      result[product.category] = (result[product.category] ?? 0) + 1;
    }
    return result as Record<CategoryFilter, number>;
  }, [products]);

  const items = useMemo(
    () => filterAndSort(products, { category, query, sort }),
    [products, category, query, sort],
  );

  return { category, setCategory, query, setQuery, sort, setSort, counts, items };
}
