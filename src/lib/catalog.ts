import type { Category, CategoryFilter, Product, SortKey } from '@/types';
import { finalPrice } from './pricing';
import { searchText } from './text';

interface CatalogQuery {
  category: CategoryFilter;
  query: string;
  sort: SortKey;
}

export function filterAndSort(
  products: Product[],
  { category, query, sort }: CatalogQuery,
  categories: Category[],
): Product[] {
  const term = searchText(query);
  const categoryLabels = new Map(categories.map((item) => [item.id, item.label]));

  const filtered = products.filter((product) => {
    if (category !== 'all' && product.category !== category) return false;
    if (!term) return true;
    const haystack = searchText(`${product.name} ${product.model} ${product.code} ${categoryLabels.get(product.category) ?? ''}`);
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
