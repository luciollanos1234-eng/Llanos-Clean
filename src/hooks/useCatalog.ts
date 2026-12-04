import { useEffect, useMemo, useState } from 'react';
import { filterAndSort } from '@/lib/catalog';
import type { Category, CategoryFilter, Product, SortKey } from '@/types';

export function useCatalog(products: Product[], categories: Category[]) {
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('featured');

  useEffect(() => {
    if (category !== 'all' && !categories.some((item) => item.id === category)) setCategory('all');
  }, [categories, category]);

  const counts = useMemo(() => {
    const result: Record<string, number> = { all: products.length };
    for (const product of products) {
      result[product.category] = (result[product.category] ?? 0) + 1;
    }
    return result as Record<CategoryFilter, number>;
  }, [products]);

  const items = useMemo(
    () => filterAndSort(products, { category, query, sort }, categories),
    [products, category, query, sort, categories],
  );

  return { category, setCategory, query, setQuery, sort, setSort, counts, items };
}
