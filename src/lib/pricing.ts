import type { Product } from '@/types';

/** Precio unitario con el descuento aplicado. */
export function finalPrice(product: Product): number {
  return product.price * (1 - product.discount / 100);
}
