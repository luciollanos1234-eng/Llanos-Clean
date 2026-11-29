import { CATEGORY_BY_ID } from '@/data/categories';
import type { CategoryFilter, Product, SortKey } from '@/types';
import { finalPrice } from './pricing';

interface CatalogQuery {
  category: CategoryFilter;
  query: string;
  sort: SortKey;
}

export function filterAndSort(products: Product[], { category, query, sort }: CatalogQuery): Product[] {
  const term = query.trim().toLowerCase();

  const filtered = products.filter((product) => {
    if (category !== 'all' && product.category !== category) return false;
    if (!term) return true;
    const haystack =
      `${product.name} ${product.model} ${product.code} ${CATEGORY_BY_ID[product.category].label}`.toLowerCase();
    return haystack.includes(term);
  });

  switch (sort) {
    case 'price-asc':
      return [...filtered].sort((a, b) => finalPrice(a) - finalPrice(b));
    case 'price-desc':
      return [...filtered].sort((a, b) => finalPrice(b) - finalPrice(a));
    case 'name':
      return [...filtered].sort((a, b) => a.name.localeCompare(b.name, 'es'));
    default:
      return filtered;
  }
}
