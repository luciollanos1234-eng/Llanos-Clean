import type { Product, Tip } from '@/types';

/** Sin acentos ni mayúsculas, para buscar. */
export const normalize = (value: string): string =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Producto elegido en el panel o, en los tips originales, el primero que coincide con la palabra clave. */
export function findTipProduct(tip: Pick<Tip, 'productId' | 'relatedProduct'>, products: Product[]): Product | undefined {
  if (tip.productId) return products.find((product) => product.active && product.id === tip.productId);
  const needle = normalize(tip.relatedProduct ?? '');
  if (!needle) return undefined;
  return products.find((product) => product.active && normalize(product.name).includes(needle));
}
