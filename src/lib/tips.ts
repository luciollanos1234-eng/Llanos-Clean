import type { Product, Tip } from '@/types';
import { searchText } from './text.js';

/** Producto elegido en el panel o, en los tips originales, el primero que coincide con la palabra clave. */
export function findTipProduct(tip: Pick<Tip, 'productId' | 'relatedProduct'>, products: Product[]): Product | undefined {
  if (tip.productId) return products.find((product) => product.active && product.id === tip.productId);
  const needle = searchText(tip.relatedProduct ?? '');
  if (!needle) return undefined;
  return products.find((product) => product.active && searchText(product.name).includes(needle));
}
